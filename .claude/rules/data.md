---
paths:
  - "src/db/**/*"
  - "src/sync/**/*"
---

# Data and sync

- Follow `docs/architecture.md`; if the code must differ, change the document in the same commit.
- Change Dexie's schema only in a new version with its upgrade. Never edit a version already deployed.
- Write the page's Y.Doc first, then the `pages` index, in one transaction.
- Try each change with existing data, a reload in the middle of an edit, two tabs open, and no internet.
- Sync: write the device before Drive; never delete a local page because a file is missing in Drive (only `deleted.json` deletes).
- Never log note contents or access tokens.
