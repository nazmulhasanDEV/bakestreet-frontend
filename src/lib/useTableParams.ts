import { useSearchParams } from 'react-router-dom'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { PRODUCTION_PAGE_SIZES } from '@/types/production'

const DEFAULT_PAGE_SIZE = 100

/**
 * A table's sorting and page, kept in the address (?sort=amount&page=2&rows=50). `prefix` tells two tables on one page
 * apart ("t" → ?tsort=…). Starts with the first column, newest or largest first.
 */
export function useTableParams<C extends string>(columns: readonly C[], prefix = '') {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const [sortParam, pageParam, rowsParam] = [`${prefix}sort`, `${prefix}page`, `${prefix}rows`]
  const first: `-${C}` = `-${columns[0]!}`
  const asked = params.get(sortParam) ?? ''
  const sort: C | `-${C}` = columns.some((c) => c === asked.replace(/^-/, '')) ? (asked as C | `-${C}`) : first
  return {
    sort,
    page: Math.max(1, Math.floor(Number(params.get(pageParam))) || 1),
    pageSize: PRODUCTION_PAGE_SIZES.find((n) => n === Number(params.get(rowsParam))) ?? DEFAULT_PAGE_SIZE,
    onSort: (next: C | `-${C}`) => update({ [sortParam]: next === first ? null : next, [pageParam]: null }),
    onPage: (n: number) => update({ [pageParam]: n > 1 ? String(n) : null }),
    onPageSize: (n: number) => update({ [rowsParam]: n === DEFAULT_PAGE_SIZE ? null : String(n), [pageParam]: null }),
  }
}
