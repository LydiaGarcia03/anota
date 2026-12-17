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

- [x] Add by file, paste, drop or the phone's camera; compressed on the device
- [x] Stored once in IndexedDB, shown offline; resize and caption
- [x] Photos nobody uses are removed only after their page leaves the trash
- [x] Page cover

## Phase 4: Phone and PWA

- [x] Home screen (recents + tree), bottom bar, formatting bar above the keyboard, "Add block" sheet
- [x] Nothing wider than the screen at 360 px, also with larger system fonts
- [x] Install button, update in the background, offline notice
- [ ] Checked on User's Android phone: the formatting bar sits above the keyboard, install, update

## Phase 5: Google Drive sync

- [x] Sign in with Google, hidden app folder, one file per page, photos uploaded once
- [x] Edits made on two devices merge without asking
- [x] "Sync paused · Sign in" when the access expires; nothing is lost
- [x] Deletions sync; a page edited on one device and deleted on the other is kept
- [x] Checked with User's Google account on the computer (the engine was also tested against a fake Drive)
- [ ] Checked on the phone, syncing with the computer

## Phase 6: Databases (after the MVP)

What User's heaviest Notion workspace uses is listed in `docs/notion-features.md`.

Built in steps. Done so far:

- [x] Step 1: a full-page database (`/` menu: Database), table view, properties text, number, select, multi-select, status, date, checkbox, URL, email, phone; option colors; rename, change type, hide and delete a property; column widths; a row opens as a page with its properties under the title
- [x] Step 2: board and list views, view tabs and "+" (rename, layout, duplicate, delete), filter, sort, group (fold in a table or list, hide on a board), column order by drag, cards dragged between board columns
- [x] Step 3: calendar (month from Monday, "Today", arrows, "No date", "+" on a day, drag to another day) and timeline (week, month or year scale, today line, drag to move, edges to change the dates)
- [ ] Step 4: gallery, side peek, bulk selection, search in a database, inline databases
- [ ] Step 5: files, formula, button, automatic properties, conditional color, templates, lock, CSV, automations

- [ ] Properties: text, number, select (colored), multi-select, status (with To-do / In progress / Done groups), date, checkbox, URL, email, phone, files
- [ ] Automatic properties: created time, last edited time, created by and last edited by (always User: one user, no accounts); person holds only User
- [ ] Formula (also shown as a progress bar) and button (e.g. adds a vote)
- [ ] Views: table, board, gallery, list, calendar and timeline (Gantt), each with its own filter, sort, grouping and visible properties; "No date" list in calendar and timeline
- [ ] View options: wrap content, vertical lines, page icon, conditional color, collapsible groups with counts, view tabs with icons
- [ ] Rows open in a side peek; properties on top with "show details"; select rows for bulk actions; search inside a database
- [ ] Inline or full page, with icon and description; database templates; lock database; CSV import and export
- [ ] Automations: when a property changes or a row is added, set properties (on the device)

## Phase 7: More writing

- [ ] Columns (license first, see decisions), equations, Mermaid, embeds by link
- [ ] Templates, backlinks, version history
- [ ] File block (PDF and others: name, size, open, download)
- [ ] Image: link on the image, crop; an uploaded image as a page's icon
- [ ] Page options: duplicate, copy contents, font (default, serif, mono), small text, full width, outline on or off, lock page, word count

## Phase 8: Advanced

- [ ] Relation, rollup
- [ ] Charts, tabs, synced blocks

## Phase 9: Without a server (proposals, each to confirm with User)

Notion does these with its servers; here they work on the device, at no cost.

- [ ] Comments as User's own notes on a block or page (margin comments), saved in the page, offline
- [ ] Reminders on dates: a notification while Anota is open, and "Upcoming events" in the sidebar (a closed app can't be woken without a server: the reminder shows when it opens)
- [ ] Share a page as a file (HTML, PDF, Markdown) through the phone's share menu; a read-only link that carries a short page in the address; after Phase 5, a copy in User's Drive that she shares from Drive
- [ ] Forms: one to add rows quickly; one for other people, whose answer comes back as a link that adds the row when User opens it
- [ ] Map view: a world map drawn in the app (public domain), pins by coordinates, offline. Street maps would need outside tiles and a new library: ask first

## Out of scope

AI, meeting transcription, a public API, and simultaneous editing between people (they need a backend).
