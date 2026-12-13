import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Download, Loader2 } from 'lucide-react'
import { NothingFound } from '@/components/orders/OrderResults'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { TablePager } from '@/components/ui/TablePager'
import { cn } from '@/lib/cn'
import { downloadBlob, toXlsx, type XlsxSheet } from '@/lib/xlsx'

export type ReportColumn<T, C extends string> = {
  label: string
  cell: (row: T) => ReactNode
  right?: boolean
  /** Long text: goes on to a second line. */
  wrap?: boolean
  /** Column width from tablets up, e.g. "w-36 lg:w-44". */
  width?: string
  /** Left out of the phone's sort buttons (it sorts the same as another column). */
  noPhoneSort?: boolean
  // A column that doesn't sort can have any key.
} & ({ key: C; plain?: false } | { key: string; plain: true })

interface ReportTableProps<T extends { id: string }, C extends string> {
  title: string
  /** The title is only read out, not shown. */
  hideTitle?: boolean
  /** Shown instead of the title, e.g. the total; `eyebrow` is a small line above it. */
  heading?: string
  eyebrow?: string
  columns: ReportColumn<T, C>[]
  data: { items: T[]; total: number; page: number }
  /** One row where the columns don't fit side by side (phones; with `wide`, every screen under 1280px). */
  phoneRow: (row: T) => ReactNode
  /** Left out when no column sorts. */
  sort?: C | `-${C}`
  onSort?: (sort: C | `-${C}`) => void
  pageSize: number
  onPage: (page: number) => void
  onPageSize: (size: number) => void
  /** Loads every row, not just this page, as an Excel sheet. */
  excel: { filename: string; sheet: () => Promise<XlsxSheet> }
  /** Many columns: the table needs a desktop's width. */
  wide?: boolean
  /** Grey heading row, and every other row shaded. */
  striped?: boolean
  /** Smaller text and less space between columns, to fit more of them. */
  compact?: boolean
}

/** A report's table: title with a download icon, sortable columns, pages. A column sorts largest (newest) first, then the other way. */
export function ReportTable<T extends { id: string }, C extends string>({
  title,
  hideTitle,
  heading,
  eyebrow,
  columns,
  data,
  phoneRow,
  sort,
  onSort,
  pageSize,
  onPage,
  onPageSize,
  excel,
  wide,
  striped,
  compact,
}: ReportTableProps<T, C>) {
  const [download, setDownload] = useState<'idle' | 'busy' | 'failed'>('idle')

  async function saveExcel() {
    setDownload('busy')
    try {
      downloadBlob(excel.filename, toXlsx(await excel.sheet()))
      setDownload('idle')
    } catch {
      setDownload('failed')
    }
  }

  const gapRight = compact ? 'pr-4' : 'pr-6'

  function sortButton(key: C, label: string, right = false) {
    const active = sort === key || sort === `-${key}`
    const Arrow = sort === key ? ArrowUp : ArrowDown
    const arrow = <Arrow size={18} aria-hidden className={cn('shrink-0 text-text-muted transition-opacity duration-150', !active && 'opacity-0 lg:group-hover:opacity-50')} />
    return (
      <button
        type="button"
        onClick={() => onSort?.(sort === `-${key}` ? key : `-${key}`)}
        className="group inline-flex min-h-11 items-center gap-1.5 font-medium whitespace-nowrap"
      >
        {right ? arrow : null}
        {label}
        {right ? null : arrow}
      </button>
    )
  }

  return (
    <section aria-label={title} className="mt-8">
      {eyebrow ? <p className="text-[13px] tracking-wider text-text uppercase">{eyebrow}</p> : null}
      <div className={cn('flex min-h-11 items-center pr-2', hideTitle ? 'justify-end' : 'justify-between')}>
        <h2 className={cn('text-xl font-bold text-text', hideTitle && 'sr-only')}>{heading ?? title}</h2>
        <Tip label="Download as Excel">
          <button
            type="button"
            aria-label={`Download ${title.toLowerCase()} as Excel`}
            disabled={data.total === 0 || download === 'busy'}
            onClick={saveExcel}
            className={cn(iconButton, 'disabled:opacity-40')}
          >
            {download === 'busy' ? <Loader2 size={22} className="animate-spin" /> : <Download size={22} strokeWidth={1.75} />}
          </button>
        </Tip>
      </div>
      {download === 'failed' ? (
        <p role="alert" className="mb-2 text-sm text-danger">
          Couldn't download the file. Try again.
        </p>
      ) : null}

      {data.items.length === 0 ? (
        <NothingFound />
      ) : (
        <div className="overflow-hidden rounded border border-border">
          <table className={cn('hidden w-full text-left text-text', compact ? 'text-sm' : 'text-[15px]', wide ? 'xl:table' : 'sm:table')}>
            <thead className={cn('border-b border-border', striped && 'bg-border-subtle')}>
              <tr className="h-[62px]">
                {columns.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={sort === c.key ? 'ascending' : sort === `-${c.key}` ? 'descending' : undefined}
                    className={cn('font-medium', c.width, c.right ? cn(gapRight, 'text-right') : 'pr-4', compact && 'first:pl-4')}
                  >
                    {c.plain ? c.label : sortButton(c.key, c.label, c.right)}
                  </th>
                ))}
                {/* Takes up the rest when every column has its own width. */}
                {columns.every((c) => c.width) ? <td /> : null}
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr
                  key={row.id}
                  className={cn('relative h-[58px] border-b border-border transition-colors duration-150 last:border-0 lg:hover:bg-black/5', striped && 'even:bg-surface')}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cn(!c.wrap && 'whitespace-nowrap', c.right ? cn('tabular text-right', gapRight) : 'pr-4', compact && 'first:pl-4')}>
                      {c.cell(row)}
                    </td>
                  ))}
                  {columns.every((c) => c.width) ? <td /> : null}
                </tr>
              ))}
            </tbody>
          </table>

          <div className={wide ? 'xl:hidden' : 'sm:hidden'}>
            {onSort ? (
              <div className="flex flex-wrap gap-x-2 border-b border-border px-4 text-sm text-text" role="group" aria-label="Sort by">
                {columns.map((c) => (c.plain || c.noPhoneSort ? null : <span key={c.key}>{sortButton(c.key, c.label)}</span>))}
              </div>
            ) : null}
            <ul>
              {data.items.map((row) => (
                <li key={row.id} className="relative border-b border-border px-4 py-3 text-[15px] text-text last:border-0">
                  {phoneRow(row)}
                </li>
              ))}
            </ul>
          </div>

          <TablePager page={data.page} pageSize={pageSize} rows={data.items.length} total={data.total} onPage={onPage} onPageSize={onPageSize} />
        </div>
      )}
    </section>
  )
}
