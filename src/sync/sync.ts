// Drive sync (docs/architecture.md, "Sync"). Each page is one file in Anota's hidden Drive
// folder: its Y.Doc as one update. Yjs merges edits from two devices, so there is never a
// conflict question. The device is always written before Drive, and a file missing in Drive
// never deletes a page here: only `deleted.json` does.

import { useSyncExternalStore } from 'react'
import * as Y from 'yjs'
import { onLocalChange } from '../db/changes'
import * as data from '../db/syncData'
import { createPref } from '../prefs'
import * as drive from './drive'
import { currentToken, forgetToken, requestToken, revokeToken } from './googleAuth'

/** Wait after the last change before sending it: edits come in bursts. */
const DEBOUNCE_MS = 3_000
/** While Anota is on screen, look for edits made on other devices this often (one small request). */
const POLL_MS = 60_000
/** Files sent or fetched at the same time. */
const PARALLEL = 4
/** A photo in Drive that no page here shows is deleted only after this: another device may be sending its page. */
const PHOTO_GRACE_MS = 2 * 24 * 60 * 60 * 1000

const DELETED_FILE = 'deleted.json'
const pageFile = (id: string) => `page-${id}.bin`
const pageIdOf = (name: string) => /^page-(.+)\.bin$/.exec(name)?.[1]
const photoIdOfFile = (name: string) => /^photo-([^.]+)\./.exec(name)?.[1]
const extensions: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg' }

/** The Google account syncing on this device; null = sync off. */
const account = createPref<{ email: string } | null>('anota.sync.account', null)
const lastSync = createPref<number>('anota.sync.last', 0)
/** Changed here since the last sync. */
const pending = createPref<boolean>('anota.sync.pending', false)

export type SyncPhase = 'idle' | 'syncing' | 'signin' | 'error'

export interface SyncStatus {
  email: string | null
  phase: SyncPhase
  error?: string
  lastSync: number
  pending: boolean
}

let phase: SyncPhase = 'idle'
let error: string | undefined
let status: SyncStatus = makeStatus()
const listeners = new Set<() => void>()

function makeStatus(): SyncStatus {
  return { email: account.get()?.email ?? null, phase, error, lastSync: lastSync.get(), pending: pending.get() }
}

function update(patch: { phase?: SyncPhase; error?: string | undefined } = {}) {
  if ('phase' in patch) phase = patch.phase!
  if ('error' in patch) error = patch.error
  status = makeStatus()
  listeners.forEach((listener) => listener())
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => status,
  )
}

const message = (err: unknown) => (err instanceof Error ? err.message : 'Sync failed.')

// --- Signing in and out ----------------------------------------------------------------

/** From a tap: opens Google's window, then syncs everything. */
export async function signIn(): Promise<void> {
  update({ error: undefined })
  try {
    const token = await requestToken()
    const email = await drive.accountEmail(token)
    // Another account: what was synced before belongs to that one.
    if (account.get()?.email !== email) {
      await data.clearSyncRecords()
      lastSync.set(0)
    }
    account.set({ email })
    pending.set(true)
    update()
    await syncNow(true)
  } catch (err) {
    update({ phase: 'error', error: message(err) })
  }
}

/** Stops syncing on this device. Pages stay here and in Drive. */
export async function signOut(): Promise<void> {
  await revokeToken()
  await data.clearSyncRecords()
  account.set(null)
  lastSync.set(0)
  pending.set(false)
  update({ phase: 'idle', error: undefined })
}

// --- Syncing ---------------------------------------------------------------------------

let running: Promise<void> | null = null
let runAgain = false

/**
 * Syncs now. `fromTap`: an expired sign-in may open Google's window; automatic syncs only
 * show "Sync paused · Sign in".
 */
export async function syncNow(fromTap = false): Promise<void> {
  const signedIn = account.get()
  if (!signedIn) return
  if (running) {
    // A tap is never swallowed by an automatic run that stops at "sign in".
    if (fromTap) return running.then(() => syncNow(true))
    runAgain = true
    return running
  }
  const run = (async () => {
    try {
      do {
        runAgain = false
        let token = currentToken()
        if (!token) {
          if (!fromTap) return update({ phase: 'signin' })
          token = await requestToken(signedIn.email)
        }
        if (!navigator.onLine) return update({ phase: 'idle' })
        update({ phase: 'syncing', error: undefined })
        pending.set(false)
        try {
          await syncOnce(token)
        } catch (err) {
          // Whatever was not sent is sent next time.
          pending.set(true)
          if (!(err instanceof drive.AuthError)) throw err
          forgetToken()
          return update({ phase: 'signin' })
        }
        lastSync.set(Date.now())
        update({ phase: 'idle' })
      } while (runAgain)
    } catch (err) {
      update({ phase: 'error', error: message(err) })
    }
  })()
  // Cleared after the run, never inside it: a run that ends before its first `await` would
  // clear `running` before it was set, and it would then stay set forever.
  running = run
  void run.finally(() => {
    if (running === run) running = null
  })
  return run
}

async function syncOnce(token: string): Promise<void> {
  const files = await drive.listFiles(token)
  const byName = new Map(files.map((file) => [file.name, file]))
  const records = await data.syncRecords()
  const local = await data.localDocs()
  const deletedHere = new Map((await data.deletedPages()).map((entry) => [entry.id, entry.deletedAt]))
  const deletedFile = byName.get(DELETED_FILE)
  const deletedInDrive: Record<string, number> = deletedFile
    ? JSON.parse(await (await drive.download(token, deletedFile.id)).text())
    : {}

  // Photos first: a page in Drive never points to a photo that isn't there yet.
  await sendPhotos(token, byName)

  const ids = new Set<string>([...local.keys()])
  for (const name of [...byName.keys(), ...records.keys()]) {
    const id = pageIdOf(name)
    if (id) ids.add(id)
  }
  const deleteHere: string[] = []
  const deletedFromDrive: string[] = []
  const cameBack: string[] = []

  await inParallel([...ids], async (id) => {
    const name = pageFile(id)
    const here = local.get(id)
    const remote = byName.get(name)
    const record = records.get(name)
    const changedHere = !record || here?.updatedAt !== record.localUpdatedAt
    const changedThere = !!remote && remote.md5Checksum !== record?.md5

    if (here && remote) {
      // In both: whoever listed it as deleted, it came back.
      if (id in deletedInDrive) cameBack.push(id)
      if (!changedHere && !changedThere) return
      let mustSend = changedHere
      if (changedThere) {
        const remoteUpdate = new Uint8Array(await (await drive.download(token, remote.id)).arrayBuffer())
        const updatedAt = await data.mergeFromDrive(id, remoteUpdate)
        // This device has edits Drive lacks (e.g. another device wrote in between).
        const merged = await data.readDoc(id)
        mustSend ||= !!merged && !sameBytes(Y.encodeStateVectorFromUpdate(merged.update), Y.encodeStateVectorFromUpdate(remoteUpdate))
        if (!mustSend) return data.putSyncRecord({ fileName: name, fileId: remote.id, md5: remote.md5Checksum ?? '', localUpdatedAt: updatedAt })
      }
      await sendPage(token, id, remote.id)
    } else if (here) {
      // Synced before and now gone from Drive: deleted forever on another device, unless it changed here since.
      if (record && id in deletedInDrive && !changedHere) deleteHere.push(id)
      else {
        // New here, or edited here after another device deleted it: it comes back.
        if (id in deletedInDrive) cameBack.push(id)
        await sendPage(token, id)
      }
    } else if (remote) {
      if (deletedHere.has(id) && record && !changedThere) {
        // Deleted forever here, unchanged in Drive since: delete it there too.
        await drive.deleteFile(token, remote.id)
        await data.deleteSyncRecord(name)
        deletedFromDrive.push(id)
      } else {
        // New from another device, or edited there after this device deleted it: it comes back.
        const remoteUpdate = new Uint8Array(await (await drive.download(token, remote.id)).arrayBuffer())
        const updatedAt = await data.mergeFromDrive(id, remoteUpdate)
        await data.putSyncRecord({ fileName: name, fileId: remote.id, md5: remote.md5Checksum ?? '', localUpdatedAt: updatedAt })
        if (deletedHere.has(id) || id in deletedInDrive) cameBack.push(id)
      }
    } else if (record) {
      await data.deleteSyncRecord(name)
    }
  })

  await data.deleteFromDrive(deleteHere)
  await data.forgetDeleted(cameBack)
  await getPhotos(token, byName)

  // deleted.json: every page deleted forever on any device, minus the ones that came back.
  const merged: Record<string, number> = { ...deletedInDrive }
  for (const [id, deletedAt] of deletedHere) if (!cameBack.includes(id)) merged[id] = Math.max(merged[id] ?? 0, deletedAt)
  const now = Date.now()
  for (const id of [...deleteHere, ...deletedFromDrive]) merged[id] ??= now
  for (const id of cameBack) delete merged[id]
  const learned = Object.entries(merged).filter(([id]) => !deletedHere.has(id) && !deleteHere.includes(id))
  if (learned.length) await data.addDeleted(learned.map(([id, deletedAt]) => ({ id, deletedAt })))
  if (JSON.stringify(sortedKeys(merged)) !== JSON.stringify(sortedKeys(deletedInDrive))) {
    await drive.upload(token, {
      fileId: deletedFile?.id,
      name: DELETED_FILE,
      content: new Blob([JSON.stringify(merged)], { type: 'application/json' }),
    })
  }

  await removeUnusedPhotos(token, files)
}

async function sendPage(token: string, id: string, fileId?: string): Promise<void> {
  const stored = await data.readDoc(id)
  if (!stored) return
  const file = await drive.upload(token, {
    fileId,
    name: pageFile(id),
    content: new Blob([stored.update as BlobPart], { type: 'application/octet-stream' }),
  })
  await data.putSyncRecord({ fileName: pageFile(id), fileId: file.id, md5: file.md5Checksum ?? '', localUpdatedAt: stored.updatedAt })
}

/** Photos never change (a new photo gets a new id), so each is sent once. */
async function sendPhotos(token: string, byName: Map<string, drive.DriveFile>) {
  const inDrive = new Set([...byName.keys()].map(photoIdOfFile).filter(Boolean))
  const missing = [...(await data.photoIds())].filter((id) => !inDrive.has(id))
  await inParallel(missing, async (id) => {
    const photo = await data.getPhoto(id)
    if (!photo) return
    await drive.upload(token, {
      name: `photo-${id}.${extensions[photo.type] ?? 'bin'}`,
      content: photo.blob,
      appProperties: { type: photo.type, width: String(photo.width), height: String(photo.height), createdAt: String(photo.createdAt) },
    })
  })
}

/** Fetches the photos the pages here show and this device lacks. */
async function getPhotos(token: string, byName: Map<string, drive.DriveFile>) {
  const have = await data.photoIds()
  const wanted = [...(await data.usedPhotoIds()).used].filter((id) => !have.has(id))
  if (!wanted.length) return
  const files = new Map([...byName.values()].flatMap((file) => {
    const id = photoIdOfFile(file.name)
    return id ? [[id, file] as const] : []
  }))
  await inParallel(wanted, async (id) => {
    const file = files.get(id)
    if (!file) return
    const blob = await drive.download(token, file.id)
    const props = file.appProperties ?? {}
    const type = props.type || blob.type
    await data.putPhoto({
      id,
      blob: new Blob([blob], { type }),
      type,
      width: Number(props.width) || 0,
      height: Number(props.height) || 0,
      size: blob.size,
      createdAt: Number(props.createdAt) || Date.now(),
    })
  })
}

/** Photos in Drive that no page shows any more (after the grace period). */
async function removeUnusedPhotos(token: string, files: drive.DriveFile[]) {
  const { used, complete } = await data.usedPhotoIds()
  if (!complete) return
  const now = Date.now()
  const unused = files.filter((file) => {
    const id = photoIdOfFile(file.name)
    return id && !used.has(id) && file.createdTime && now - Date.parse(file.createdTime) > PHOTO_GRACE_MS
  })
  await inParallel(unused, (file) => drive.deleteFile(token, file.id))
}

/** Runs `task` on every item, `PARALLEL` at a time. Stops at the first error. */
async function inParallel<T>(items: T[], task: (item: T) => Promise<unknown>): Promise<void> {
  let next = 0
  let failed = false
  const worker = async () => {
    while (!failed && next < items.length) {
      const item = items[next++]
      try {
        await task(item)
      } catch (err) {
        failed = true
        throw err
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker))
}

function sameBytes(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((byte, i) => byte === b[i])
}

const sortedKeys = (record: Record<string, number>) => Object.keys(record).sort()

// --- Automatic sync --------------------------------------------------------------------

let debounce: ReturnType<typeof setTimeout> | undefined
let started = false

/** Syncs at start, after edits, when the connection returns, and when Anota is put away. */
export function startAutoSync() {
  if (started) return
  started = true
  onLocalChange(() => {
    if (!account.get()) return
    if (!pending.get()) {
      pending.set(true)
      update()
    }
    clearTimeout(debounce)
    debounce = setTimeout(() => void syncNow(), DEBOUNCE_MS)
  })
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && pending.get()) void syncNow()
    if (document.visibilityState === 'visible') void syncNow()
  })
  // Edits from other devices show up while Anota stays open. Only with a valid sign-in: a
  // timer never asks to sign in.
  setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine && !running && currentToken()) void syncNow()
  }, POLL_MS)
  void syncNow()
}
