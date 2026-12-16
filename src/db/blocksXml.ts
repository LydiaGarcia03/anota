import * as Y from 'yjs'

// Changes to a page's blocks made without its editor (the page may not be open), written in
// the Y.XmlFragment the way BlockNote writes them: a `blockGroup` of `blockContainer`s
// (attribute `id`), each holding its content node and, when nested, another `blockGroup`.

/** A new block with a random id. Missing attributes take their defaults in the editor. */
export function newBlockXml(type: string, attrs: Record<string, string> = {}): Y.XmlElement {
  const container = new Y.XmlElement('blockContainer')
  container.setAttribute('id', crypto.randomUUID())
  const content = new Y.XmlElement(type)
  for (const [key, value] of Object.entries(attrs)) content.setAttribute(key, value)
  container.insert(0, [content])
  return container
}

function rootGroup(fragment: Y.XmlFragment): Y.XmlElement {
  const first = fragment.get(0)
  if (first instanceof Y.XmlElement && first.nodeName === 'blockGroup') return first
  const group = new Y.XmlElement('blockGroup')
  fragment.insert(0, [group])
  return group
}

/** Adds blocks at the end of the page. */
export function appendBlocks(fragment: Y.XmlFragment, blocks: Y.XmlElement[]) {
  const group = rootGroup(fragment)
  group.insert(group.length, blocks)
}

function forEachContainer(node: Y.XmlFragment | Y.XmlElement, visit: (container: Y.XmlElement) => void) {
  for (const child of node.toArray()) {
    if (!(child instanceof Y.XmlElement)) continue
    if (child.nodeName === 'blockContainer') visit(child)
    forEachContainer(child, visit)
  }
}

function contentNode(container: Y.XmlElement) {
  const first = container.get(0)
  return first instanceof Y.XmlElement ? first : undefined
}

/** Removes the blocks that link to `pageId`. Returns how many were removed. */
export function removePageLinks(fragment: Y.XmlFragment, pageId: string): number {
  const found: Y.XmlElement[] = []
  forEachContainer(fragment, (container) => {
    const content = contentNode(container)
    if (content?.nodeName === 'pageLink' && content.getAttribute('pageId') === pageId) found.push(container)
  })
  for (const container of found) {
    const parent = container.parent as Y.XmlElement | null
    if (!parent) continue
    const index = parent.toArray().indexOf(container)
    if (index >= 0) parent.delete(index, 1)
  }
  return found.length
}

/** Whether some block of the page links to `pageId`. */
export function hasPageLink(fragment: Y.XmlFragment, pageId: string): boolean {
  let found = false
  forEachContainer(fragment, (container) => {
    const content = contentNode(container)
    if (content?.nodeName === 'pageLink' && content.getAttribute('pageId') === pageId) found = true
  })
  return found
}

/** A block's element, with its nested blocks. `clone()` it to insert it in another page. */
export function findBlockXml(fragment: Y.XmlFragment, blockId: string): Y.XmlElement | undefined {
  let found: Y.XmlElement | undefined
  forEachContainer(fragment, (container) => {
    if (!found && container.getAttribute('id') === blockId) found = container
  })
  return found
}
