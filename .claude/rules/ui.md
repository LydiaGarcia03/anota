---
paths:
  - "src/components/**/*"
  - "src/pages/**/*"
  - "src/editor/**/*"
  - "src/styles/**/*"
---

# UI

- Compare with the matching image in `docs/mock/` before and after the change; values are in `docs/design.md`.
- Colors only through the tokens of `src/styles/base.css`. Check both themes.
- One component for phone and computer; the difference is in CSS. Use JavaScript only when the structure really changes.
- Check at 360, 412 and 1440 px: nothing wider than the screen.
- Real `<button>`, `<a>` and `<input>`; an icon-only button has an `aria-label`.
- A component file exports only components (fast refresh); plain functions go in a `.ts` file.
