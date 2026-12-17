# Design

Approved by User for the MVP (2026-12-15). The images in `docs/mock/` are the reference. They show sample content, not her notes. The goal: someone coming from Notion finds everything where they expect it, with Anota's own icons, colors and mark. Don't use Notion's name, logo or illustrations in the app.

| Image | Shows |
| --- | --- |
| `01-page-toggles` | Page, sidebar tree, breadcrumb, collapsible headings, outline |
| `02-blocks-slash-menu` | To-dos, columns, callout, table, quote, `/` menu |
| `03-page-light` | Light theme |
| `04-block-actions-menu` | Menu of the block handle |
| `05` to `07-database-*` | The same database as table, board and calendar (Phase 6) |
| `08-search` | Ctrl K |
| `09-settings-sync` | Drive, backup, theme, install |
| `10` to `13-phone-*` | Home, page, add block, database |

## Identity

- Name: **Anota**. Mark: a lowercase "a" with a curious face (`public/favicon.svg`, chosen by User). Keep it simple: a version with a bow was rejected as too busy.
- Amber accent on neutral surfaces. The accent marks the action or the current place, never decoration.

## Tokens

Colors are CSS variables in `src/styles/base.css`, with the same names in both themes: surfaces (`--bg`, `--side`, `--pop`), lines and states (`--line`, `--hover`, `--selected`), text (`--text`, `--muted`), accent (`--accent`, `--accent-bg`, `--on-accent`), danger for what deletes (`--danger`, `--danger-bg`) and tags (`--blue`, `--green`, `--pink`, each with `-bg`). Never write a raw color in a component. Text keeps a contrast of at least 4.5:1.

Type: Inter for the interface and notes, JetBrains Mono for code, both bundled with the app (no font request, works offline). Until they are, the system font is used.

| | Computer | Phone |
| --- | --- | --- |
| Page title | 40 px | 30 px |
| Heading 2 | 21 px | 18 px |
| Note text | 16 px | 16 px |
| Interface | 14 px | 16 px |

## Layout

- Computer: 256 px sidebar (can be hidden), 44 px top bar, text column of 760 px, databases up to 1040 px.
- Phone (below 600 px): no sidebar. Home is recents + tree; bottom bar with home, search, new page, settings. While editing, the bar becomes the formatting bar. Classes `only-wide` and `only-narrow` hide what one of the two doesn't show; the phone's styles are in `src/styles/phone.css`.
- Widths used in `@media`: 600 px and 900 px. Don't add others without a reason.
- Grid columns that hold page content are `minmax(0, 1fr)`, so a long line never widens the page.

## Interaction

- The block handle appears on hover on the left. On the phone its actions open in a sheet.
- Popovers close with Esc and with a click outside, and give the focus back.
- Touch targets are at least 44 px on the phone. Everything works with the keyboard.
- Deleting shows "Undo"; only "Delete forever" asks for a second tap.
