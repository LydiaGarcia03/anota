# Decisions

Newest first. Add the date, the decision and the reason. Don't reopen one without new information.

## 2026-12-16

- **Databases, step 3: calendar as in docs/mock/07 (weeks from Monday), timeline as in Notion** (no mock): a calendar or timeline starts with only the title shown and a "Date" property added when there is none; "New" there dates the page today. The timeline has no table beside it and no grouping yet, and three scales (week, month, year) instead of Notion's seven. Events and bars are dragged with the mouse only (pointer events, not the browser's drag and drop); on a touch screen a tap opens the page and the dates change there.
- **Databases, step 2, as in Notion**: a click on the open view's tab opens its settings; filters and sorts show as chips under the toolbar; every filter must match (Notion's "and"; "or" groups are left out for now); a filter without a value hides nothing; a new row takes its group's value and what the filters ask for; a board hides "No …" when it is empty. On the phone the views are one button that lists them, and a board's groups go one under the other (docs/mock/13). The open view is remembered per device, not synced. Dragging (columns, cards) uses the browser's drag and drop, which a touch screen may not offer: on the phone a card's group is changed in the row's page.
- **Databases, step 1, as in Notion**: a new database has a Name and a Tags column and a table view, and gets a blue table icon (Notion shows a table glyph when there is none; Anota's icons are per page, so it is set and can be changed). Default status options are Notion's (Not started, In progress, Done, in the To-do / In progress / Complete groups). In an option list, Enter picks the first match; "Create" only when nothing matches. "New" opens the new row as a full page until the side peek exists (step 4). On a touch screen a tap on a row's title opens it (no "Open" on hover).
- **Popovers take the focus once they are placed**, and prefer a text field: before, a hidden popover couldn't take it and the first key went nowhere (or to a button).
- **Sync in Settings as in the mock, plus a "Disconnect this device" row** (not in the mock; needed to stop syncing or change account). The mock's "Manage" button for photos is left out: nothing to manage yet. The sync state is at the foot of the sidebar and of the phone's home; a tap syncs (and asks Google again when the access expired).
- **Sync detects edits here by `docs.updatedAt`, not by the Yjs state vector:** a state vector doesn't change when text is only deleted.
- **The Google client ID lives in `app.config.json`**, not in a GitHub secret or `.env.local`: it is public by design (it ships in every page, and Google accepts it only from the authorized origins `https://lydiagarcia03.github.io` and `http://localhost:5180`), so one place serves the computer and the deploy. Anota has its own Google Cloud project (the hidden Drive folder belongs to the project). The client secret is never used. The `VITE_GOOGLE_CLIENT_ID` secret User created in GitHub is unused and can be deleted.
- **Every Notion feature except AI** (User's request, after mapping her heaviest workspace in `docs/notion-features.md`): the roadmap now has timeline and formulas in Phase 6, database automations (run on the device), and Phase 9 for what Notion does with servers, rethought without one: comments as notes to herself, local reminders, sharing by file or by a link that carries the page, forms whose answers come back as links, an offline map. Person and "created by" hold only User (one user, no accounts; sharing between people stays out). Still out: AI, meeting transcription, a public API, real-time editing between people.
- **Phone as in the mocks** (Notion's mobile web couldn't be studied live: it needs the app or a phone-sized window): no sidebar below 600 px; the home is recents (cards) + favorites + tree + Trash; the top bar of a page is "back to the parent" + favorite + actions; the bottom bar (home, search, new page, settings) becomes the formatting bar while the cursor is in the text: add block, turn into, bold, to-do, photo, link, undo. "Add block" lists the mock's blocks first, then the rest of the `/` menu, which adds them the same way. Rejected: the sidebar as a drawer on the phone (the mock has none).
- **Formatting bar above the keyboard** through `interactive-widget=resizes-content` (Chrome shrinks the page with the keyboard) instead of measuring the keyboard in JavaScript.
- **Updates wait until the app is hidden**: a new version downloads in the background and is applied when the app is hidden, after every change is saved, so the page never reloads under someone writing; afterwards a message says which version arrived. Rejected: vite-plugin-pwa's `autoUpdate` (can reload in the middle of an edit).
- **Offline notice**: a toast when the connection drops and an "Offline" badge while it lasts; nothing is blocked.
- **Outside the mock, do as Notion does** (User's request): same features, structure and flows, with Anota's look. The hard constraints still win. Before building, study the feature live in Notion, hovering over everything. Never Notion's AI features (User's request).
- **Image block as in Notion** (studied live): "Add an image" with Upload and Link tabs; on hover, handles on both sides (a centered image grows on both sides) and a toolbar with align, caption, full screen, download and "⋯" (replace, caption, alt text, full screen, download, original size, delete); caption written under the image; Space or double click opens the full screen viewer (zoom, download, close). Paste and drop add images; other files are refused with a message. Rejected: Notion's Unsplash and GIPHY tabs (keyed or paid services), comments (out of scope), "Copy image" (the clipboard can't take WebP).
- **Our own image block** with BlockNote's `image` name and props, instead of BlockNote's, whose toolbar and file panel differ from Notion's. Its converters (Markdown, HTML) keep working.
- **Images from the web are copied to the device**, so pages work offline; if a site blocks copying, the block keeps the address and says it needs the internet.
- **Cover as in Notion**: "Add cover" puts a random gallery cover; on hover "Change cover" (Gallery, Upload, Link, Remove), "Reposition" (drag, Save position or Cancel) and download. The gallery is colors and gradients drawn by the app. Rejected: Notion's photo textures and Unsplash (pictures that aren't ours, need the internet).
- **Unused photos are removed at startup**, only when no page uses them (the trash included) and after a day, so undo in an open tab still finds them. Backup format 2 includes photos.
- **Trash as in Notion**: a panel from the sidebar with search, Restore and Delete forever (asks first); a page in the trash opens read only with a banner; its link in the parent hides and comes back on restore. Rejected: Notion's automatic deletion after 30 days ("never lose a note").
- **Floating outline** as in mock 01 and Notion: a dash per heading at the right edge, the current one in the accent; hovering lists the headings, a click scrolls there (opening toggles around it). Shown from two headings on and only from 1200 px wide, so it never covers text; not on phones.
- **Page link preview** as in Notion: after resting the mouse on a link (450 ms), a card with the page's icon, title and first lines, read from the page index (the page is not opened). Mouse only; a touch opens the page.
- **Markdown through BlockNote's converters** and an editor never shown. Export: "Export as Markdown" in the page menus, one `.md` with `# Title` first; a callout becomes a quote and a link to a page a text link with its address (Markdown has neither). Import: from Settings, one or more files, each a new page at the top level as in Notion; a first `# Heading` is the title, otherwise the file name. Images become links until Phase 3, so nothing is dropped. Rejected for now: exporting subpages in a zip (would need a zip dependency).
- **Backup = one JSON file** (`anota-backup-<date>.json`) with every page's Y.Doc, the trash included, plus the deleted list (photos join in Phase 3). Importing asks first, then merges each page with Yjs: pages already here are never replaced and nothing is removed. Rejected: "replace everything" (could lose notes).
- **Settings screen** (`#/settings`) as in mock 09, with only what works today (backup, theme); Drive and Install join in their phases.
- **The index repairs itself at startup**: a stored doc without an index row gets one, so no note stays invisible.
- **Search index per block** (id, type, text), so a result opens at its block.
- **Recents on the device, favorites in the page** (favorites sync, recents don't).

- **BlockNote 0.58 with Yjs 13** through `withCollaboration` from `@blocknote/core/yjs`, plus `y-prosemirror` (MIT, a required peer). Rejected for now: `@blocknote/core/y` (Yjs 14, still a release candidate).
- **Toggle open/closed state** moved from BlockNote's `toggle-<id>` keys to `anota.openToggles` (shared origin with Tabi).
- **New pages get a first block with a random id**: BlockNote would give every page `initialBlockId`.
- **Emoji names in English only**; the other languages are left out of the offline cache.
- **Page icons**: line icons in a color, or emojis. No icon shows a gray page in the tree and breadcrumb. Tree rows show "+" and "⋯" on hover.

- **MVP = phases 1 to 5** of the roadmap. Databases come right after.
- **Two-way merge with Yjs, one Drive file per page.** Notes change far more often than Tabi's trips; asking "this device or Drive?" at each conflict would tire User.

## 2026-12-15

- **No backend; Google Drive for sync**, like Tabi. Rejected: Supabase (free projects pause when idle) and Firebase (photo storage needs the paid plan). Both would also put the notes in a database to secure.
- **Hidden app folder (`drive.appdata`)**: the app can't see User's other files. Consequence accepted: no sharing with other people.
- **Own Google Cloud project**, separate from Tabi's, so their hidden folders don't mix.
- **BlockNote** for the editor: block-based, with slash menu, drag handle and Yjs built in. Its main packages are MPL-2.0.
- **A database row is a page.** One model for everything, as in the app User comes from.
- **A view is separate from the data**: the same database can be a table and a board.
- **Name: Anota. Icon: the "a" with a face**, in amber. Rejected names: Tijolo, Burrow, Jotree, Inkfold, Fumi, Jotari, Notabi. Rejected icons: note-cat, bow, "a" with a bow.
- **UI in English**, like Tabi.

## Open

- **License of the repo.** It matters for columns: `@blocknote/xl-multi-column` is GPL-3.0 or paid. Either the app becomes GPL-3.0, or columns are built without that package. Decide before Phase 7.
