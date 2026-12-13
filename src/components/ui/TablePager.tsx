import type { ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { iconButton } from '@/components/ui/DetailSection'
import { cn } from '@/lib/cn'
import { PRODUCTION_PAGE_SIZES } from '@/types/production'

interface TablePagerProps {
  page: number
  pageSize: number
  /** Rows on this page. */
  rows: number
  total: number
  onPage: (page: number) => void
  onPageSize: (size: number) => void
  /** Shown on the left, e.g. "3 rows selected". */
  children?: ReactNode
}

/** A table's footer: "Rows per page: 100 ▾  1–5 of 5  ‹ ›". */
export function TablePager({ page, pageSize, rows, total, onPage, onPageSize, children }: TablePagerProps) {
  const first = rows > 0 ? (page - 1) * pageSize + 1 : 0
  const last = rows > 0 ? first + rows - 1 : 0
  const arrow = cn(iconButton, 'text-text disabled:opacity-30 lg:size-9')
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-end gap-x-6 border-t border-border px-2 py-1 text-sm text-text">
      {children}
      <label className="flex min-h-11 items-center gap-2">
        Rows per page:
        <span className="relative">
          <select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-11 appearance-none rounded bg-transparent pr-7 pl-2 lg:h-9 lg:hover:bg-black/5"
          >
            {PRODUCTION_PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-text-muted" aria-hidden />
        </span>
      </label>
      <p className="tabular" aria-live="polite">
        {first}–{last} of {total}
      </p>
      <div className="flex gap-1">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={arrow}>
          <ChevronLeft size={22} />
        </button>
        <button type="button" aria-label="Next page" disabled={last >= total} onClick={() => onPage(page + 1)} className={arrow}>
          <ChevronRight size={22} />
        </button>
      </div>
    </div>
  )
}
