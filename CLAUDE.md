# Anota

Personal notes app: pages inside pages, made of blocks, with databases later. It should feel as familiar to use as Notion, with its own identity. Runs on GitHub Pages as an offline PWA.

Owner: referred to as **User** (never by name, in any project file). **Talk to her in Portuguese (pt-BR).** Everything in the project is in **English**: code, file names, comments, commits, UI text, docs.

## Read when relevant

- `docs/roadmap.md`: scope, phases and what is done. Read it before starting any feature; work only on the phase User asks for.
- `docs/architecture.md`: data model, storage and sync design. Read it before touching `src/db/` or `src/sync/`.
- `docs/design.md`: tokens, layout and interaction. Read it before any UI work, with the matching image in `docs/mock/`.
- `docs/decisions.md`: what was decided and rejected, and why. Check it before proposing an alternative.

## Hard constraints

1. **Zero cost.** No service, API or dependency that could ever bill User.
2. **No backend.** Static hosting only. Data lives on the device, optionally synced to User's own Google Drive.
3. **No secrets in the repo** (it is public), and no real notes of User's in code, tests, docs or screenshots.
4. **Never lose a note.** Deleting goes to the trash; a schema change ships with its migration; a failed sync leaves the device's data untouched.
5. **Offline first.** Every feature except sync works without internet.

## Commands

- `npm run dev`: http://localhost:5180/anota/ (the port is fixed)
- `npm run lint` and `npm run build` (typecheck + build): both must pass before saying something works
- `npm run version:patch` / `npm run version:minor`: bumps `app.config.json`

## Stack

Vite, React, TypeScript, vite-plugin-pwa. Added by the phase that needs them: BlockNote (`@blocknote/core`, `react`, `mantine`), Yjs, Dexie. Keep dependencies few and free; ask before adding any other, and check its license: `@blocknote/xl-*` packages are GPL-3.0 or paid (see decisions).

BlockNote and Yjs change often: read the installed version's types or current docs instead of relying on memory.

## Rules that are easy to miss

- **Shared origin:** Anota and User's other app (Tabi) are both on `lydiagarcia03.github.io`, so they share localStorage and IndexedDB. Prefix every localStorage key with `anota.`, name the database `anota`, and never call `localStorage.clear()` or delete a database you didn't create.
- **Hash routing** (`#/page/<id>`): GitHub Pages has no server rewrites. Public files use `import.meta.env.BASE_URL` (base is `/anota/`).
- **A database row is a page.** Never create a separate row entity.
- **The page's Y.Doc is the source of truth**; the Dexie `pages` table is an index derived from it.
- IDs are `crypto.randomUUID()`, created on the device.
- No emojis in the app's own UI: line icons drawn in SVG. (A page's icon chosen by User may be anything.)
- Platforms: latest Chrome on desktop and Android. Don't add work for iOS/Safari unless asked.

## Working agreements

- Explain simply, in Portuguese, and say which files changed and why.
- For a visible UI choice not covered by the mock, show User options before building.
- Small commits with clear English messages. **Never add Claude as author or co-author.**
- Commit or push only when User asks. A push to `main` deploys: use `/release`.
- When a phase item is done, tick it in `docs/roadmap.md`. When something is decided or rejected, add it to `docs/decisions.md` with the date. Keep this file under 150 lines: details go in `docs/`.
- Reference for patterns that already work (Drive sign-in, sync, PWA install, theme): https://github.com/LydiaGarcia03/tabi (`src/sync/`, `src/install.ts`, `src/theme.ts`). Adapt, don't copy its trip logic.
