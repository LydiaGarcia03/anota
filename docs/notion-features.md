# Notion features in use

Mapped on 2026-12-16 from a Notion workspace User uses heavily (read only: nothing was edited). It lists features, never content. Notion AI is left out on purpose (User's request): agents, chat, "Ask AI" buttons, AI autofill, meeting notes.

Status: **have** = in Anota now; **phase N** = planned in `docs/roadmap.md`; **new** = added to the roadmap on 2026-12-16 (database items in Phase 6, editor and page items in Phase 7); **out** = out of scope today (see the end).

## How the pages connect

- A hub page: a quote, a simple table used as an index, then links to every sub-page and database.
- Most areas are **full-page databases** whose rows are pages with their own body (chapters, concepts, stories, references, exercises, content ideas, products).
- The same idea is repeated as a **select** in several databases (a "stage" option set), not as a relation: consistent option sets across databases matter more than relations here.
- Rows are opened in a **side peek**; their pages hold properties on top and a normal page body below (headings, tables, quotes, to-dos, links to sub-pages).
- Some databases come from Notion's own templates: documents, projects (board + Gantt), ideas with voting, a resource gallery, a content calendar.

## Pages and blocks

| Feature | Status |
| --- | --- |
| Pages inside pages, icon (emoji or line icon), title, breadcrumb, "Edited X ago", favorite | have |
| Text, headings 1–3, bulleted and numbered lists, to-dos, toggles, quote, callout, divider, code, simple table, link to page | have |
| Block text and background colors (e.g. toggles on a blue background) | have |
| Bold, italic, links, inline colors | have |
| Image block: resize, align, caption, full screen, download, alt text | have |
| Image: **link on the image** (shown under it, editable) | new |
| Image: **crop** | new |
| **File block** (PDF and others: name, size, download, open) | new |
| Embeds (Google Drive, PDF preview) | phase 7 |
| Code block used as a plain-text diagram | have (check monospace wrapping) |
| Simple table with a **header row** | check |
| Cover: photo or gallery color, reposition | have |
| **Uploaded image as the page icon** | new |
| Floating outline of headings | have |
| Hover: block handle (+ and ⋮⋮); sidebar row "⋯" and "+"; page link preview | have |

## Page options ("⋯" menu)

| Feature | Status |
| --- | --- |
| Copy link, move to, move to trash | have |
| **Duplicate page**, **copy page contents** | new |
| **Font**: default / serif / mono; **small text**; **full width** | new |
| Turn the floating outline on or off per page | new |
| **Lock page** (read only until unlocked) | new |
| **Word count** and who/when edited last | new (when only) |
| Version history | phase 7 |
| Comments, notifications, share | phase 9 (without a server) |
| Suggest edits | out (needs other people) |

## Databases (Phase 6)

### Properties seen

title, text, number, select (colored, also with emoji such as star ratings), multi-select, **status** (with To-do / In progress / Done groups), date, **person**, **files**, **URL**, **created time**, **created by**, **last edited time**, **last edited by**, **formula shown as a progress bar**, **button** (adds a vote), vote count.

All of these are in Phase 6, formula and button included. Person, "created by" and "edited by" hold only User (one user, no accounts).

### Views seen

| View | What was used | Status |
| --- | --- | --- |
| Table | wrap content on/off, vertical lines, page icon, column order per view, hidden properties per view, title column not first | phase 6 |
| Table **grouped** by a property | collapsible groups with counts and "+ New" in each | phase 6 (grouping) |
| Board | grouped by select or status, colored columns with counts, empty groups shown, "+ New page" per group; card hover: edit title, "⋯" | phase 6 |
| Gallery | small cards without a preview image: icon, title, one property | phase 6 |
| Calendar | month grid, "Today", arrows, "No date (n)" list, "+" on a day on hover | phase 6 |
| **Timeline / Gantt** | today marker, scale (month…), "No date (n)", "Today" | phase 6 |
| List, chart, feed, map, form | offered by Notion, not used here | list: phase 6; chart: phase 8; map, form: phase 9 |

### Around the views

| Feature | Status |
| --- | --- |
| View tabs with an icon or emoji in the name, "+" to add a view | phase 6 |
| Toolbar: filter, sort, search in the database, view settings | phase 6 |
| View settings: layout, property visibility, filter, sort, group, **conditional color**, copy link to view | phase 6 (conditional color: new) |
| "Open pages in": side peek / center / full page | new (side peek) |
| Database **description** under the title; database icon | new |
| Row hover: "Open", "+" insert below, drag, **select checkbox** (bulk actions) | phase 6 |
| Row page: properties on top, "show details" side panel, empty page offering templates | phase 6 |
| **Database templates** ("New template"), custom label of the New button | new |
| "Mine" views filtered by the current person | out (one user) |
| **Lock database** | new |
| Database automations | phase 6 |
| Edit properties, data source, "Turn into" | phase 6 |

## Workspace

| Feature | Status |
| --- | --- |
| Sidebar: private pages, favorites, teamspaces | have (private + favorites) |
| Upcoming events in the sidebar (from calendar dates) | phase 9 |
| Inbox, meetings, chat, agents | out (AI or other people) |

## Decided (2026-12-16)

User wants every non-AI feature. See `docs/decisions.md` and the roadmap:

- **Database automations**: in Phase 6, run on the device.
- **Person, created by, edited by**: only User (one user, no accounts).
- **Comments, notifications, sharing, forms, maps**: Phase 9, rethought without a server (notes to herself, local reminders, sharing by file or link, forms answered by link, an offline map).
- Still out: AI, meeting transcription, a public API, real-time editing between people.
