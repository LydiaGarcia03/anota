// Google sign-in for Drive sync (Google Identity Services, token model), as in Tabi: the
// browser gets an access token of about one hour for Anota's hidden Drive folder only.
// No backend and no client secret; the client ID is public (docs/decisions.md).

import { createPref } from '../prefs'

/** Only the hidden app folder in User's Drive: Anota can't see any other file. */
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
/** Stop using a token a minute before it expires. */
const MARGIN_MS = 60_000

const storedToken = createPref<{ token: string; expiresAt: number } | null>('anota.sync.token', null)

interface TokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}

interface GoogleOAuth2 {
  initTokenClient(config: {
    client_id: string
    scope: string
    callback: (response: TokenResponse) => void
    error_callback?: (error: { type: string; message?: string }) => void
  }): { requestAccessToken(options?: { prompt?: string; login_hint?: string }): void }
  revoke(token: string, done?: () => void): void
}

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } }
  }
}

let scriptLoading: Promise<GoogleOAuth2> | null = null

function loadGoogleScript(): Promise<GoogleOAuth2> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2)
  scriptLoading ??= new Promise<GoogleOAuth2>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const oauth2 = window.google?.accounts?.oauth2
      if (oauth2) resolve(oauth2)
      else reject(new Error('Google sign-in didn’t load.'))
    }
    script.onerror = () => {
      scriptLoading = null
      script.remove()
      reject(new Error('Couldn’t reach Google. Check the internet connection.'))
    }
    document.head.appendChild(script)
  })
  return scriptLoading
}

/** A token that is still valid, without asking anything (null = sign in again). */
export function currentToken(): string | null {
  const stored = storedToken.get()
  return stored && stored.expiresAt - MARGIN_MS > Date.now() ? stored.token : null
}

export function forgetToken() {
  storedToken.set(null)
}

/**
 * Opens Google's sign-in window. Must run from a tap: browsers block the pop-up otherwise.
 * With `email`, an account that already allowed Anota only confirms.
 */
export async function requestToken(email?: string): Promise<string> {
  const oauth2 = await loadGoogleScript()
  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: __APP__.googleClientId,
      scope: SCOPE,
      callback: (response) => {
        if (!response.access_token) {
          reject(new Error(response.error_description || response.error || 'Google sign-in failed.'))
          return
        }
        storedToken.set({ token: response.access_token, expiresAt: Date.now() + (response.expires_in ?? 3600) * 1000 })
        resolve(response.access_token)
      },
      error_callback: (error) =>
        reject(new Error(error.type === 'popup_closed' ? 'The sign-in window was closed.' : error.message || 'Google sign-in failed.')),
    })
    client.requestAccessToken(email ? { prompt: '', login_hint: email } : { prompt: 'select_account' })
  })
}

/** Revokes Anota's access to the Drive folder (the files stay in Drive). */
export async function revokeToken(): Promise<void> {
  const token = currentToken()
  forgetToken()
  if (!token) return
  try {
    const oauth2 = await loadGoogleScript()
    await new Promise<void>((resolve) => oauth2.revoke(token, resolve))
  } catch {
    // Offline: the token expires by itself within the hour.
  }
}
