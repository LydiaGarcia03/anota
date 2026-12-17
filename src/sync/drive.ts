// Google Drive REST calls, all inside Anota's hidden app folder (appDataFolder). The Drive
// API is free; the files count towards User's Drive storage.

const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'
const TIMEOUT_MS = 60_000

export interface DriveFile {
  id: string
  name: string
  /** Changes only when the content does (Drive's `version` also rises for nothing). */
  md5Checksum?: string
  createdTime?: string
  appProperties?: Record<string, string>
}

const FILE_FIELDS = 'id,name,md5Checksum,createdTime,appProperties'

/** The access expired or was revoked: sign in again. */
export class AuthError extends Error {}

async function call(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new Error('Couldn’t reach Google Drive. Check the internet connection.')
  }
  if (response.ok) return response
  if (response.status === 401) throw new AuthError('Google sign-in expired.')
  const body = await response.text()
  if (/storageQuotaExceeded/.test(body)) {
    throw new Error('Your Google Drive is full. Free some space, then sync again: everything is still on this device.')
  }
  // Only the status and Google's reason: never the token or a note.
  const reason = /"reason":\s*"([^"]+)"/.exec(body)?.[1]
  throw new Error(`Google Drive error ${response.status}${reason ? ` (${reason})` : ''}.`)
}

export async function accountEmail(token: string): Promise<string> {
  const data = await (await call(token, `${API}/about?fields=user(emailAddress)`)).json()
  return data.user?.emailAddress ?? ''
}

export async function listFiles(token: string): Promise<DriveFile[]> {
  const files: DriveFile[] = []
  let pageToken = ''
  do {
    const params = new URLSearchParams({ spaces: 'appDataFolder', fields: `nextPageToken,files(${FILE_FIELDS})`, pageSize: '1000' })
    if (pageToken) params.set('pageToken', pageToken)
    const data = await (await call(token, `${API}/files?${params}`)).json()
    files.push(...(data.files ?? []))
    pageToken = data.nextPageToken ?? ''
  } while (pageToken)
  return files
}

export async function download(token: string, fileId: string): Promise<Blob> {
  return (await call(token, `${API}/files/${fileId}?alt=media`)).blob()
}

/** Creates the file (no `fileId`) or replaces its content. Returns its new state. */
export async function upload(
  token: string,
  file: { fileId?: string; name: string; content: Blob; appProperties?: Record<string, string> },
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = { name: file.name, appProperties: file.appProperties }
  if (!file.fileId) metadata.parents = ['appDataFolder']
  const body = new FormData()
  body.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }))
  body.append('file', file.content)
  const url = file.fileId
    ? `${UPLOAD}/files/${file.fileId}?uploadType=multipart&fields=${FILE_FIELDS}`
    : `${UPLOAD}/files?uploadType=multipart&fields=${FILE_FIELDS}`
  return (await call(token, url, { method: file.fileId ? 'PATCH' : 'POST', body })).json()
}

export async function deleteFile(token: string, fileId: string): Promise<void> {
  try {
    await call(token, `${API}/files/${fileId}`, { method: 'DELETE' })
  } catch (error) {
    // Already gone (deleted by another device): fine.
    if (!(error instanceof Error && /error 404/.test(error.message))) throw error
  }
}
