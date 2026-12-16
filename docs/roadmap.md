# Roadmap

Phases 1 to 5 are the MVP. Finish and check one phase before starting the next. Tick items as they are done.

How User takes notes today (seen in her current app, with her permission): deep nesting (area → course → subject → topic), pages made mostly of collapsible headings, an icon on almost every page. Fast navigation between levels matters more than sophisticated views.

## Phase 0: Setup

- [x] Vite + React + TypeScript + PWA base, icons, design tokens
- [x] GitHub Actions deploy
- [ ] Repository created, Pages on, first deploy open on the computer and installed on the phone

## Phase 1: Pages and editor

- [x] Spike first: one BlockNote editor bound to a Y.Doc, saved in Dexie and restored after a reload. Confirm the collaboration API of the installed version and that collapsible headings work. Report to User before going on.
- [x] Page tree in the sidebar: create, rename, nest without limit, expand/collapse, reorder and move by drag and "Move to"
- [x] Page: icon, title, breadcrumb, hash routing
- [x] Blocks: text, headings 1 to 4, collapsible headings 1 to 3, bulleted, numbered and to-do lists, toggle, callout, quote, divider, code, simple table, link to page
- [x] `/` menu and Markdown shortcuts (`#`, `-`, `1.`, `[]`, `>`, ```` ``` ```` followed by a space)
- [x] Block handle menu: turn into, color, duplicate, move to, copy link, delete
- [x] Creating a page inside a page adds its link there
- [x] Autosave with no save button; light and dark themes

## Phase 2: Finding and keeping safe

- [x] Search (Ctrl K) by title and content, opening at the block found; "Create page" when nothing fits
- [x] Recents and favorites
- [x] Trash: restore, delete forever (with a second tap)
- [x] Backup: export and import one file with everything; import never overwrites without asking
- [x] Export a page as Markdown; import Markdown
- [x] Floating outline of the page's headings; preview on hover of a page link

## Phase 3: Photos

- [ ] Add by file, paste, drop or the phone's camera; compressed on the device
- [ ] Stored once in IndexedDB, shown offline; resize and caption
- [ ] Photos nobody uses are removed only after their page leaves the trash
- [ ] Page cover

## Phase 4: Phone and PWA

- [ ] Home screen (recents + tree), bottom bar, formatting bar above the keyboard, "Add block" sheet
- [ ] Nothing wider than the screen at 360 px, also with larger system fonts
- [ ] Install button, update in the background, offline notice

## Phase 5: Google Drive sync

- [ ] Sign in with Google, hidden app folder, one file per page, photos uploaded once
- [ ] Edits made on two devices merge without asking
- [ ] "Sync paused · Sign in" when the access expires; nothing is lost
- [ ] Deletions sync; a page edited on one device and deleted on the other is kept

## Phase 6: Databases (after the MVP)

- [ ] Properties: text, number, select, multi-select, status, date, checkbox, URL, email, phone, files
- [ ] Views: table, board, gallery, list, calendar, each with its own filter, sort, grouping and visible properties
- [ ] Inline or full page; CSV import and export

## Phase 7: More writing

- [ ] Columns (license first, see decisions), equations, Mermaid, embeds by link
- [ ] Templates, backlinks, version history

## Phase 8: Advanced

- [ ] Relation, rollup, formula
- [ ] Timeline, charts, tabs, synced blocks

## Out of scope

AI, meeting transcription, automations, maps, forms, a public API, sharing, comments and simultaneous editing between people. Sharing would need a backend or a different Drive permission.
