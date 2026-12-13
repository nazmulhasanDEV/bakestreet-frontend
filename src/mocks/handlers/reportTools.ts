import { validDay } from '@/lib/time'
import { errorResponse } from '@/mocks/utils'
import type { OrderPayment } from '@/types/orders'
import { PRODUCTION_PAGE_SIZES } from '@/types/production'
import type { LedgerMethod } from '@/types/reports'

// What the report handlers share.

export function groupBy<T, K>(list: T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>()
  for (const item of list) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])
  return groups
}

export const MAX_RANGE_DAYS = 366

/** ?from=&to=, checked; or the error to send. */
export function parseRange(url: URL) {
  const from = validDay(url.searchParams.get('from'))
  const to = validDay(url.searchParams.get('to'))
  const fieldErrors: Record<string, string> = {}
  if (!from) fieldErrors.from = 'Enter a valid from date.'
  if (!to) fieldErrors.to = 'Enter a valid to date.'
  if (from && to && from > to) fieldErrors.to = 'To date must be on or after the from date.'
  if (from && to && (Date.parse(to) - Date.parse(from)) / 86_400_000 > MAX_RANGE_DAYS) fieldErrors.to = 'Choose a range of one year or less.'
  if (!from || !to || Object.keys(fieldErrors).length > 0) return { error: errorResponse(400, Object.values(fieldErrors)[0]!, fieldErrors) }
  return { from, to }
}

/** ?sort=&page=&pageSize= of a table, checked; or the error to send. */
export function parseTable<C extends string>(url: URL, columns: readonly C[], first: C) {
  const asked = url.searchParams.get('sort') ?? `-${first}`
  const column = columns.find((c) => c === asked.replace(/^-/, ''))
  if (!column) return { error: errorResponse(400, 'Invalid "sort".') }
  const pageSize = Number(url.searchParams.get('pageSize') ?? 100)
  const page = Number(url.searchParams.get('page') ?? 1)
  if (!(PRODUCTION_PAGE_SIZES as readonly number[]).includes(pageSize) || !Number.isInteger(page) || page < 1) {
    return { error: errorResponse(400, 'Invalid "page" or "pageSize".') }
  }
  return { column, direction: asked.startsWith('-') ? -1 : 1, page, pageSize }
}

/** The rows sorted (ties: newest first) and one page of them: the last one when a later page was asked for. */
export function tablePage<T, C extends keyof T>(rows: T[], table: { column: C; direction: number; page: number; pageSize: number }, newest: (a: T, b: T) => number) {
  const { column, direction, pageSize } = table
  const sorted = [...rows].sort((a, b) => direction * (a[column] < b[column] ? -1 : a[column] > b[column] ? 1 : 0) || newest(a, b))
  const page = Math.min(table.page, Math.max(1, Math.ceil(sorted.length / pageSize)))
  return { items: sorted.slice((page - 1) * pageSize, page * pageSize), total: sorted.length, page, pageSize }
}

/** ?name=a,b as a list. */
export const listOf = (url: URL, name: string) => (url.searchParams.get(name) ?? '').split(',').filter(Boolean)

/** A payment's method, with "other" told apart. */
export const ledgerMethod = (p: OrderPayment): LedgerMethod => (p.method === 'other' ? (p.tender ?? 'other') : p.method)
