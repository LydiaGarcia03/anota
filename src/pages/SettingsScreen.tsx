import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '../components/icons/Icon'
import type { UiIconName } from '../components/icons/paths'
import { askConfirm, showToast } from '../components/overlays'
import { Menu } from '../components/Popover'
import { backupFileName, BackupError, exportBackup, importBackup, readBackup } from '../db/backup'
import { download } from '../download'
import { installApp, useInstallState, type InstallState } from '../install'
import { useOnline } from '../network'
import { openPage } from '../router'
import { signIn, signOut, syncNow, useSyncStatus } from '../sync/sync'
import { syncLine, timeAgo } from '../sync/syncText'
import { setTheme, useThemeChoice, type ThemeChoice } from '../theme'

// Settings (docs/mock/09-settings-sync.png).

function Row({ icon, title, text, children }: { icon: UiIconName; title: string; text: string; children: ReactNode }) {
  return (
    <div className="settings-row">
      <Icon name={icon} size={20} className="settings-row-icon" />
      <div className="settings-row-text">
        <div className="settings-row-title">{title}</div>
        <div className="settings-row-hint">{text}</div>
      </div>
      {children}
    </div>
  )
}

/** Google Drive sync (docs/mock/09-settings-sync.png). */
function SyncSection() {
  const status = useSyncStatus()
  const online = useOnline()
  const line = syncLine(status, online)
  const syncing = status.phase === 'syncing'

  if (!status.email) {
    return (
      <section className="settings-card" aria-labelledby="settings-sync">
        <h2 id="settings-sync">Google Drive sync</h2>
        <Row icon="cloud" title="Not connected" text="Your pages on every device, through a private folder in your Drive.">
          <button type="button" className="primary-button" disabled={!online} onClick={() => void signIn()}>
            Connect
          </button>
        </Row>
        {status.error && <p className="settings-sync-error">{status.error}</p>}
      </section>
    )
  }

  const state = status.phase === 'idle' && status.lastSync ? `${line.text} · ${timeAgo(status.lastSync)}` : line.text
  return (
    <section className="settings-card" aria-labelledby="settings-sync">
      <h2 id="settings-sync">Google Drive sync</h2>
      <Row icon={line.icon} title={`Connected · ${status.email}`} text={`Pages and photos go to a private app folder in your Drive. ${state}.`}>
        <button type="button" className="primary-button" disabled={syncing || !online} onClick={() => void syncNow(true)}>
          {syncing ? 'Syncing…' : 'Sync now'}
        </button>
      </Row>
      {status.error && <p className="settings-sync-error">{status.error}</p>}
      <Row icon="image" title="Photos" text="Compressed on this device, then uploaded once in the background.">
        {null}
      </Row>
      <Row icon="clock" title="When Google asks again" text="Access lasts about an hour. Keep writing: changes wait here and one tap sends them.">
        <button type="button" className="secondary-button" disabled={!online || syncing} onClick={() => void syncNow(true)}>
          Sign in
        </button>
      </Row>
      <Row icon="signOut" title="Disconnect this device" text="Stops syncing here. Your pages stay on this device and in your Drive.">
        <button
          type="button"
          className="secondary-button"
          disabled={syncing}
          onClick={() =>
            askConfirm({
              title: 'Disconnect Google Drive?',
              text: 'This device stops syncing. Nothing is deleted, here or in your Drive.',
              confirmLabel: 'Disconnect',
              danger: false,
              onConfirm: () => void signOut(),
            })
          }
        >
          Disconnect
        </button>
      </Row>
    </section>
  )
}

const themeNames: Record<ThemeChoice, string> = { system: 'Same as the device', light: 'Light', dark: 'Dark' }

const installText: Record<InstallState, string> = {
  ready: 'Opens full screen and works without internet.',
  installed: 'Opens full screen and works without internet.',
  unavailable: 'Opens full screen and works without internet. If the button is off, use Chrome’s menu: Install app or Add to home screen.',
}

export function SettingsScreen() {
  const theme = useThemeChoice()
  const install = useInstallState()
  const [themeMenu, setThemeMenu] = useState<HTMLElement>()
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const onExport = async () => {
    setBusy(true)
    try {
      download(await exportBackup(), backupFileName())
    } catch (error) {
      console.error('Backup failed', error)
      showToast('Could not make the backup')
    } finally {
      setBusy(false)
    }
  }

  /** Each Markdown file becomes a new page at the top level; nothing existing changes. */
  const onMarkdown = async (files: File[]) => {
    setBusy(true)
    const ids: string[] = []
    try {
      const { importMarkdown } = await import('../editor/markdown')
      for (const file of files) ids.push(await importMarkdown(file.name, await file.text()))
      showToast(`Imported ${ids.length} ${ids.length === 1 ? 'page' : 'pages'}`)
      if (ids.length === 1) openPage(ids[0])
    } catch (error) {
      console.error('Markdown import failed', error)
      showToast(ids.length ? `The import stopped after ${ids.length} ${ids.length === 1 ? 'page' : 'pages'}` : 'Could not import this file')
    } finally {
      setBusy(false)
    }
  }

  const onFiles = (list: FileList | null) => {
    const files = [...(list ?? [])]
    if (!files.length) return
    const backups = files.filter((file) => /\.json$/i.test(file.name))
    if (!backups.length) return void onMarkdown(files)
    if (files.length > 1) return showToast('Choose one backup at a time, or only Markdown files')
    void onBackup(backups[0])
  }

  const onBackup = async (file: File) => {
    setBusy(true)
    try {
      const plan = await readBackup(file)
      if (!plan.pages.length) return showToast('This backup has no pages')
      const parts = [
        plan.added && `${plan.added} new ${plan.added === 1 ? 'page' : 'pages'} will be added.`,
        plan.merged && `${plan.merged} ${plan.merged === 1 ? 'page is' : 'pages are'} already here: the backup is merged into them, and nothing on this device is removed.`,
      ]
      askConfirm({
        title: 'Import this backup?',
        text: parts.filter(Boolean).join(' '),
        confirmLabel: 'Import',
        danger: false,
        onConfirm: () => {
          setBusy(true)
          importBackup(plan)
            .then(() => showToast('Backup imported'))
            .catch((error: unknown) => {
              console.error('Import failed', error)
              showToast('The import stopped: pages imported so far are kept')
            })
            .finally(() => setBusy(false))
        },
      })
    } catch (error) {
      if (!(error instanceof BackupError)) console.error('Reading the backup failed', error)
      showToast(error instanceof BackupError ? error.message : 'Could not read this file')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="settings">
      <h1>Settings</h1>

      <SyncSection />

      <section className="settings-card" aria-labelledby="settings-data">
        <h2 id="settings-data">Your data</h2>
        <Row icon="download" title="Backup" text="One file with every page and photo, including the ones in Trash.">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => void onExport()}>
            Export
          </button>
        </Row>
        <Row icon="file" title="Import" text="Markdown or an Anota backup. Pages already here are merged, never replaced.">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => fileInput.current?.click()}>
            Import
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain"
            multiple
            hidden
            onChange={(event) => {
              onFiles(event.target.files)
              // The same file can be chosen again.
              event.target.value = ''
            }}
          />
        </Row>
      </section>

      <section className="settings-card" aria-labelledby="settings-app">
        <h2 id="settings-app">App</h2>
        <Row icon="sun" title="Appearance" text={`Light, dark or the same as the device. Now: ${themeNames[theme]}.`}>
          <button type="button" className="secondary-button" aria-haspopup="menu" onClick={(event) => setThemeMenu(event.currentTarget)}>
            Switch theme
          </button>
        </Row>
        <Row icon="phone" title="Install on this device" text={installText[install]}>
          {install === 'installed' ? (
            <span className="settings-row-state">Installed</span>
          ) : (
            <button type="button" className="secondary-button" disabled={install !== 'ready'} onClick={() => void installApp()}>
              Install
            </button>
          )}
        </Row>
        <p className="settings-version">
          {__APP__.name} {__APP__.version} · Updates arrive in the background.
        </p>
      </section>

      {themeMenu && (
        <Menu
          anchor={themeMenu}
          label="Theme"
          onClose={() => setThemeMenu(undefined)}
          actions={(Object.keys(themeNames) as ThemeChoice[]).map((choice) => ({
            label: themeNames[choice],
            icon: <Icon name={choice === theme ? 'check' : 'blank'} />,
            onSelect: () => setTheme(choice),
          }))}
        />
      )}
    </div>
  )
}
