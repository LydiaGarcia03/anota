import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The app's name and version live in app.config.json (bumped by `npm run version:patch|minor`).
const app = JSON.parse(readFileSync('app.config.json', 'utf8')) as AppConfig

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // index.html's %APP_NAME% (the tab's title).
    { name: 'app-config-html', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', app.name) },
    // Installable app + offline app shell. The notes are in IndexedDB. A new version waits
    // until the app is hidden (src/update.ts), so it never reloads under someone writing.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      devOptions: { enabled: false },
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: app.name,
        short_name: app.name,
        description: app.description,
        lang: 'en',
        // Stable identity of the installed app: never change it.
        id: '/anota/',
        start_url: '/anota/',
        scope: '/anota/',
        display: 'standalone',
        theme_color: '#181a1b',
        background_color: '#181a1b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // BlockNote splits emoji names into one file per language; Anota uses only English,
        // so the others are never cached (each is 100-260 kB).
        globIgnores: ['**/assets/{ar,de,es,fa,fr,he,hr,is,it,ja,ko,nb,nl,pl,pt,ru,sk,tr,uk,uz,vi,zh,zh-hant}-*.js'],
        // Hash routing: every page is index.html.
        navigateFallback: 'index.html',
      },
    }),
  ],
  // Served from https://lydiagarcia03.github.io/anota/
  base: '/anota/',
  define: { __APP__: JSON.stringify(app) },
  // 5180 only: it is the local origin to authorize for Google sign-in (5173, 5177 and 5178 belong to other projects).
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
})
