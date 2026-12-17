import type * as Y from 'yjs'
import type { PageRow } from '../db/database'
import type { Property, PropValue, View } from '../db/dbModel'

/** What every database view (table, board, list) gets from DatabaseView. */
export interface ViewProps {
  databaseId: string
  database: Y.Doc
  view: View
  /** Every property, in the view's order (hidden ones included). */
  properties: Property[]
  /** The rows the view shows: filtered and sorted. */
  rows: PageRow[]
  editable: boolean
  /** Adds a row that shows in this view (and in `groupKey`'s group, with `values`); returns its id. */
  onNewRow: (groupKey?: string, values?: Record<string, PropValue>) => Promise<string>
}
