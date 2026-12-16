# Architecture

Designed before any code. If the Phase 1 spike proves a part wrong, change this file in the same commit.

## Overview

```
React UI ── BlockNote editor ── Y.Doc (one per page)
                                  │  saved on change (debounced)
                                  ▼
                        IndexedDB through Dexie   ← source of truth on the device
                                  │  optional, when signed in
                                  ▼
                     User's Google Drive, hidden app folder
```

There is no server. Phones and computers only meet through Drive files.

## Data model

Each page has one **Y.Doc** with two parts:

- `content` (`Y.XmlFragment`): the blocks, edited by BlockNote.
- `meta` (`Y.Map`): title, icon, cover, parentId, order, kind, favorite, createdAt, trashedAt, and later `props` (a row's property values) and `schema` / `views` (for a database).

Everything about a page is in its Y.Doc, so a rename on the phone and an edit on the computer merge the same way as text does.

Dexie database `anota`:

| Table | Key | Holds |
| --- | --- | --- |
| `docs` | pageId | The Y.Doc encoded as one update (`Uint8Array`), updatedAt |
| `pages` | id | Index derived from `meta` (title, icon, parentId, order, kind, favorite, trashedAt, updatedAt) and, for search, the text of each block with its id and type |
| `deleted` | id | Pages deleted forever and when, so sync deletes them elsewhere (`deleted.json`) |
| `photos` | id | Blob, type, width, height, size |
| `sync` | fileName | Drive file id, MD5 and the Yjs state vector at the last sync |

Rules:

- All writes go through `src/db/`. Components never call Dexie directly.
- `pages` can always be rebuilt from `docs`. Never write to it alone. At startup, any doc without a complete row gets its row rebuilt.
- Backup (`src/db/backup.ts`): JSON with `app`, `format` (2), `exportedAt`, `pages` (id + Y.Doc update in base64), `deleted` and `photos` (id, type, size and the file in base64). Import checks every page opens before writing, then applies each update through `changeDoc` (a merge).
- `kind` is `page` or `database`. **A row is a page whose parent is a database**: it opens, nests, searches and syncs like any page.
- `order` is a fractional index (a string between its neighbors), so moving a page changes only that page.
- Two devices can move pages into each other. When the tree has a cycle, the app shows the page of the cycle with the newest move at the top level; nothing disappears.
- A page whose parent is missing shows at the top level.
- Trash: `trashedAt` hides the page and the pages inside it; restoring sets it back to 0. "Delete forever" removes the docs and rows of the page and everything inside it, removes its link from the parent, records the ids in `deleted`, and first drops the pages from memory in every tab so no pending save brings them back.
- The tree and recents read only `pages`. A Y.Doc is loaded only when its page opens.
- Device preferences (theme, expanded pages, recents) are in localStorage under `anota.*` and don't sync.

## Saving

Updates are saved about 500 ms after the last change, and at once when the page closes or is hidden (`visibilitychange`). Two tabs of the same browser exchange updates with a `BroadcastChannel`, so one never overwrites the other.

## Photos

Compressed on the device before saving (longest side 2000 px, WebP or JPEG; a smaller original is kept if the copy would be bigger; GIF and SVG are kept as they are, up to 25 MB). A photo never changes: replacing it creates a new id, so each is uploaded once. The document stores `photo:<id>`, resolved to an object URL when shown (`src/db/photos.ts`).

- Image blocks keep BlockNote's `image` name and props (`url`, `caption`, `name` as alt text, `previewWidth`, `textAlignment`). The cover is `meta.cover` (`''`, `photo:<id>` or `gallery:<name>`) and `meta.coverY` (0 to 100).
- An image added by a web address (Link tab, pasted HTML, Markdown) is copied into `photos` and the block then points to it; if the site refuses, the block keeps the address and needs the internet.
- Each `pages` row lists the photos its page uses (`photos`). At startup, after the index is repaired, photos used by no page (the trash included) and older than a day are deleted. The day leaves room for undo in an open tab.
- Backup format 2 carries every photo in base64; importing adds the photos missing here before merging the pages.

## Sync (Phase 5)

Same sign-in as Tabi: Google Identity Services token model, scope `drive.appdata` only. The access token lasts about one hour and can't be renewed without a backend, so an automatic sync with an expired token only shows "Sync paused · Sign in" (the pop-up needs a tap).

**Anota needs its own Google Cloud project.** The hidden app folder belongs to the app's project: using Tabi's would mix both apps' files.

Files in the app folder: `page-<id>.bin` (encoded Y.Doc), `photo-<id>.<ext>`, `deleted.json` (ids deleted forever, with dates).

For each page: unchanged on both sides, skip; changed here, upload; changed in Drive, download and `Y.applyUpdate`; changed on both, download, merge, upload. No conflict question, because Yjs merges both.

- Detect changes in Drive by `md5Checksum`, never by `version` (Drive raises it for changes nobody made).
- The device is written before Drive. An error at any point leaves the device's data as it was.
- Drive has no safe "write only if unchanged": after an upload, the next sync compares again and merges what another device wrote in between.
- Deleted forever here but edited there after the deletion: the page comes back.

## Folders

```
src/
  components/   UI parts, grouped by area when there are many
  pages/        screens: state and layout only
  editor/       BlockNote schema, custom blocks, slash menu
  db/           Dexie schema, migrations, page tree, search index
  sync/         Google sign-in, Drive REST calls, sync engine
  styles/       one file per area; tokens in base.css
docs/           this documentation and the mock
```
