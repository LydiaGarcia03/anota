// Bringing a block into view: from a block link, a search result or the outline.

export const blockElement = (blockId: string) =>
  document.querySelector<HTMLElement>(`.bn-block-outer[data-id="${CSS.escape(blockId)}"]`)

/** Opens the closed toggles around a block, so it can be seen. */
export function openTogglesAround(element: HTMLElement) {
  for (let outer = element.parentElement?.closest('.bn-block-outer'); outer; outer = outer.parentElement?.closest('.bn-block-outer')) {
    const button = [...outer.querySelectorAll<HTMLButtonElement>('.bn-toggle-button')].find(
      (candidate) => candidate.closest('.bn-block-outer') === outer,
    )
    if (button?.getAttribute('aria-expanded') === 'false') button.click()
  }
}

/** Scrolls to a block, opening toggles around it; `flash` highlights it for a moment. */
export function showBlock(blockId: string, { flash = true, block = 'center' as ScrollLogicalPosition } = {}) {
  const element = blockElement(blockId)
  if (!element) return
  openTogglesAround(element)
  element.scrollIntoView({ block, behavior: flash ? 'auto' : 'smooth' })
  if (!flash) return
  element.classList.add('is-flashing')
  setTimeout(() => element.classList.remove('is-flashing'), 1600)
}
