import { createContext, useContext } from 'react'
import { buildTree, type PageTree } from './db/tree'

/** The page tree, read once at the top of the app and shared (sidebar, breadcrumb, links). */
export const PagesContext = createContext<PageTree>(buildTree([]))

export const usePages = () => useContext(PagesContext)
