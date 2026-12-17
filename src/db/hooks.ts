import { liveQuery } from 'dexie'
import { useEffect, useState, useSyncExternalStore } from 'react'
import type * as Y from 'yjs'
import { db } from './database'
import { readProperties, readViews, schemaOf, viewsOf, type Property, type View } from './dbModel'
import { acquireDoc, releaseDoc } from './docs'
import { metaOf, readMeta, type PageMeta } from './pageMeta'
import { buildTree, type PageTree } from './tree'

// The tree reads only the `pages` index; a Y.Doc is loaded only when its page opens.

const emptyTree = buildTree([])

/** The page tree, updated on every change (also from other tabs). Undefined while loading. */
export function usePageTree(): PageTree | undefined {
  const [tree, setTree] = useState<PageTree>()
  useEffect(() => {
    const subscription = liveQuery(() => db.pages.toArray()).subscribe({
      next: (rows) => setTree(buildTree(rows)),
      error: (error: unknown) => {
        console.error('Reading the pages failed', error)
        setTree(emptyTree)
      },
    })
    return () => subscription.unsubscribe()
  }, [])
  return tree
}

/** The open page's Y.Doc; undefined while it loads. */
export function usePageDoc(pageId: string): Y.Doc | undefined {
  const [loaded, setLoaded] = useState<{ pageId: string; doc: Y.Doc }>()
  useEffect(() => {
    let active = true
    void acquireDoc(pageId).then((doc) => {
      if (active) setLoaded({ pageId, doc })
    })
    return () => {
      active = false
      void releaseDoc(pageId)
    }
  }, [pageId])
  return loaded?.pageId === pageId ? loaded.doc : undefined
}

/** Last `meta` read of each open doc, so React gets the same object until it changes. */
const metaCache = new WeakMap<Y.Doc, PageMeta>()

function cachedMeta(doc: Y.Doc): PageMeta {
  let meta = metaCache.get(doc)
  if (!meta) {
    meta = readMeta(doc)
    metaCache.set(doc, meta)
  }
  return meta
}

interface DatabaseShape {
  properties: Property[]
  views: View[]
}

const shapeCache = new WeakMap<Y.Doc, DatabaseShape>()
const readShape = (doc: Y.Doc): DatabaseShape => ({ properties: readProperties(doc), views: readViews(doc) })

/** A database's properties and views, re-read when either changes. */
export function useDatabaseShape(doc: Y.Doc): DatabaseShape {
  return useSyncExternalStore(
    (onChange) => {
      const observer = () => {
        shapeCache.set(doc, readShape(doc))
        onChange()
      }
      schemaOf(doc).observe(observer)
      viewsOf(doc).observe(observer)
      return () => {
        schemaOf(doc).unobserve(observer)
        viewsOf(doc).unobserve(observer)
      }
    },
    () => {
      let shape = shapeCache.get(doc)
      if (!shape) {
        shape = readShape(doc)
        shapeCache.set(doc, shape)
      }
      return shape
    },
  )
}

/** The page's `meta`, re-read when it changes. */
export function usePageMeta(doc: Y.Doc): PageMeta {
  return useSyncExternalStore(
    (onChange) => {
      const meta = metaOf(doc)
      const observer = () => {
        metaCache.set(doc, readMeta(doc))
        onChange()
      }
      meta.observe(observer)
      return () => meta.unobserve(observer)
    },
    () => cachedMeta(doc),
  )
}
