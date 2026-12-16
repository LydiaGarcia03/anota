# Decisions

Newest first. Add the date, the decision and the reason. Don't reopen one without new information.

## 2026-12-16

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
