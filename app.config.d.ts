/** The shape of app.config.json: the app's name and version (read by vite.config.ts, given to the app as __APP__). */
interface AppConfig {
  name: string
  description: string
  /** major.minor.patch: patch/minor bumped with each deploy, major only when User decides. */
  version: string
  /**
   * The OAuth client of Anota's own Google Cloud project (Phase 5 sync). Public by design: it
   * is in every built page, and Google accepts it only from the origins authorized there. The
   * client secret is never used and never goes in the repo.
   */
  googleClientId: string
}

declare const __APP__: AppConfig
