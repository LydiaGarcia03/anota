import { useMemo } from 'react'
import { shownPages } from '../../db/tree'
import { usePages } from '../../pagesContext'
import { recentPages } from '../../prefs'

/** Recent pages (newest first, at most `count`) and favorites (by title), never from the trash. */
export function useShortcuts(count: number) {
  const tree = usePages()
  const recentIds = recentPages.use()
  return useMemo(() => {
    const shown = new Map(shownPages(tree).map((page) => [page.id, page]))
    return {
      recents: recentIds.flatMap((id) => shown.get(id) ?? []).slice(0, count),
      favorites: [...shown.values()].filter((page) => page.favorite).sort((a, b) => a.title.localeCompare(b.title)),
    }
  }, [tree, recentIds, count])
}
