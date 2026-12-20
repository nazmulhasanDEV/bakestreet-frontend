export const PRODUCTION_PAGE_SIZES = [25, 50, 100] as const
export type ProductionSort = 'name' | '-name' | 'quantity' | '-quantity'

// GET /api/production/summary?from=&to=&store=&q=&sort=&page=&pageSize=
//   400 bad or missing dates, or a range over a year
export interface ProductionSummaryQuery {
  /** Due days, YYYY-MM-DD, inclusive. */
  from: string
  to: string
  /** Store ids; empty = every store. */
  store: string[]
  /** Part of the item's name. */
  q: string
  sort: ProductionSort
  page: number
  pageSize: number
}

export interface ProductionRow {
  /** Stable id of the row: the catalog item's id, or the name for items that aren't in the catalog. */
  key: string
  name: string
  /** Total pieces across all orders. */
  quantity: number
}

export interface ProductionSummaryResponse {
  items: ProductionRow[]
  /** Rows matching the dates and filters, across all pages. */
  total: number
  /** The page returned: the last one when a later page was asked for. */
  page: number
  pageSize: number
}

// GET /api/production/items?key=&from=&to=&store=&option[size]=&sort=&page=&pageSize=
//   One item's order lines in the range. `option[<column key>]=<value>` narrows by a size, flavor…; several must all match.
//   400 as above; 404 no such item
export interface ProductionItemQuery {
  /** ProductionRow.key */
  key: string
  from: string
  to: string
  store: string[]
  /** Column key → chosen value. */
  options: Record<string, string>
  /** 'name', 'quantity' or 'option[<column key>]'; a leading "-" reverses it. */
  sort: string
  page: number
  pageSize: number
}

export interface ProductionColumn {
  /** The option's label in lower case ("SIZE" and "Size" are one column). */
  key: string
  label: string
  /** Every value ordered in the range, A–Z, whatever the filters; null for free text (notes, inscription, photo), which has no filter. */
  values: string[] | null
}

/** One line of one order. */
export interface ProductionLine {
  /** The order item's id. */
  id: string
  orderId: string
  orderNumber: number
  name: string
  quantity: number
  /** Column key → value; a column the line has nothing for is missing. */
  options: Record<string, string>
}

export interface ProductionItemResponse {
  name: string
  /** Total pieces in the range: the same number as in the summary. */
  quantity: number
  /** Total pieces of the lines that match the option filters, across all pages. */
  filteredQuantity: number
  columns: ProductionColumn[]
  items: ProductionLine[]
  total: number
  page: number
  pageSize: number
}
