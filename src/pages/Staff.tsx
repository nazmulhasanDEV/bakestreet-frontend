import type { ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { CopyButton } from '@/components/customers/CopyButton'
import { PageFooter } from '@/components/layout/PageFooter'
import { InfoBanner } from '@/components/orders/OrderControls'
import { LoadError } from '@/components/reports/pieces'
import { EditStaff } from '@/components/staff/EditStaff'
import { StaffAvatar } from '@/components/staff/StaffAvatar'
import { useStaffList } from '@/components/staff/useStaff'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { cn } from '@/lib/cn'
import { useOverlayParam } from '@/lib/useOverlayParam'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { ApiError } from '@/services/http'
import { ROLE_NAMES, STAFF_ROLES, type StaffMember, type StaffRole } from '@/types/staff'

const ABOUT: Record<'all' | StaffRole, string> = {
  all: 'All active staff accounts for your bakery.',
  owner: 'Full access to quotes, orders, catalog, settings, reports, and plan.',
  manager: 'Day-to-day ops for quotes, orders, and catalog — without reports or plan.',
  clerk: 'Counter staff: takes orders and payments at the register.',
  kitchen: 'Kitchen display only.',
  kitchen_leader: 'Kitchen display plus order edits, payments, and refunds on the floor.',
}

const nameOf = (m: StaffMember) => `${m.firstName} ${m.lastName}`.trim()

/** Settings → Staff: ?tab= is the role, ?sort=-name turns the order around, ?edit= opens Edit Staff over it. */
export function Staff() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const edit = useOverlayParam('edit')
  const role = STAFF_ROLES.find((r) => r === params.get('tab')) ?? null
  const sort = params.get('sort') === '-name' ? '-name' : 'name'
  const { data, error, refetch, isRefetching, isPlaceholderData } = useStaffList(role, sort)
  const refused = error instanceof ApiError && error.status === 403

  const tab = (value: 'all' | StaffRole, label: string) => ({ value, label: data ? `${label} (${data.counts[value]})` : label })

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Staff</h1>
            <p className="mt-2 text-base text-text-muted lg:text-xl lg:leading-8">View staff accounts and access codes, or add a new team member.</p>
          </div>
          <Tip label="Add staff: coming soon">
            <button
              type="button"
              aria-label="Add staff (coming soon)"
              aria-disabled="true"
              className="flex size-12 shrink-0 cursor-default items-center justify-center rounded-full bg-accent text-white shadow-md"
            >
              <Plus size={24} />
            </button>
          </Tip>
        </div>

        {refused ? (
          <p role="alert" className="mt-6 rounded bg-surface px-6 py-12 text-center text-sm text-text">
            {error.message}
          </p>
        ) : (
          <>
            <div className="mt-4 mb-4">
              <UnderlineTabs
                label="Role"
                tabs={[tab('all', 'All'), ...STAFF_ROLES.map((r) => tab(r, ROLE_NAMES[r]))]}
                value={role ?? 'all'}
                onChange={(v) => update({ tab: v === 'all' ? null : v })}
              />
            </div>
            <InfoBanner>{ABOUT[role ?? 'all']}</InfoBanner>

            {data ? (
              <div className={cn('mt-4 transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
                {data.staff.length === 0 ? (
                  <p className="rounded bg-surface px-6 py-12 text-center text-sm text-text-muted">{role ? `No ${ROLE_NAMES[role].toLowerCase()} accounts yet.` : 'No staff yet.'}</p>
                ) : (
                  <StaffTable staff={data.staff} showRole={!role} sort={sort} onSort={() => update({ sort: sort === 'name' ? '-name' : null })} onEdit={edit.open} />
                )}
              </div>
            ) : error ? (
              <LoadError what="staff" error={error} onRetry={() => refetch()} retrying={isRefetching} />
            ) : (
              <Skeleton className="mt-4 h-96 rounded" />
            )}
          </>
        )}
        <PageFooter />
      </div>
      {edit.value ? <EditStaff key={edit.value} id={edit.value} onClose={edit.close} /> : null}
    </Tooltip.Provider>
  )
}

interface StaffTableProps {
  staff: StaffMember[]
  /** On the All tab, the role under each name. */
  showRole: boolean
  sort: 'name' | '-name'
  onSort: () => void
  onEdit: (id: string) => void
}

function StaffTable({ staff, showRole, sort, onSort, onEdit }: StaffTableProps) {
  const Arrow = sort === 'name' ? ArrowUp : ArrowDown
  const sortButton = (
    <button type="button" onClick={onSort} className="inline-flex min-h-11 items-center gap-1.5 font-medium">
      Name
      <Arrow size={18} className="text-text-muted" aria-hidden />
    </button>
  )
  const person = (m: StaffMember): ReactNode => (
    <span className="flex min-w-0 items-center gap-4">
      <StaffAvatar member={m} />
      <span className="min-w-0">
        <span className="block font-bold break-words text-text">{nameOf(m)}</span>
        {showRole ? <span className="block text-sm text-text-muted">{ROLE_NAMES[m.role]}</span> : null}
      </span>
    </span>
  )
  const code = (m: StaffMember) =>
    m.accessCode ? (
      <span className="inline-flex items-center gap-1">
        <span className="font-mono font-bold tracking-wider">{m.accessCode}</span>
        <CopyButton value={m.accessCode} label={`${nameOf(m)}'s access code`} />
      </span>
    ) : (
      '—'
    )
  const locations = (m: StaffMember) => m.stores.map((s) => s.name).join(', ') || '—'
  const pencil = (m: StaffMember) =>
    m.canEdit ? (
      <Tip label="Edit">
        <button type="button" aria-label={`Edit ${nameOf(m)}`} onClick={() => onEdit(m.id)} className={iconButton}>
          <Pencil size={18} />
        </button>
      </Tip>
    ) : null

  return (
    <div className="overflow-hidden rounded bg-surface">
      <table className="hidden w-full text-left text-[15px] text-text md:table">
        <thead className="border-b border-border">
          <tr className="h-14">
            <th scope="col" aria-sort={sort === 'name' ? 'ascending' : 'descending'} className="w-2/5 pl-4 font-medium">
              {sortButton}
            </th>
            <th scope="col" className="w-44 pr-4 font-medium">
              Access Code
            </th>
            <th scope="col" className="pr-4 font-medium">
              Locations
            </th>
            <th scope="col" className="w-16">
              <span className="sr-only">Edit</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {staff.map((m) => (
            <tr key={m.id} className="h-16 border-b border-border-subtle transition-colors duration-150 last:border-0 lg:hover:bg-black/5">
              <td className="py-2 pr-4 pl-4">{person(m)}</td>
              <td className="pr-4">{code(m)}</td>
              <td className="py-2 pr-4">{locations(m)}</td>
              <td className="pr-3">
                <span className="flex justify-end">{pencil(m)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="text-[15px] text-text md:hidden">
        <div className="border-b border-border px-4 text-sm">{sortButton}</div>
        <ul>
          {staff.map((m) => (
            <li key={m.id} className="border-b border-border-subtle py-3 pr-2 pl-4 last:border-0">
              <div className="flex min-h-11 items-center justify-between gap-2">
                {person(m)}
                {pencil(m)}
              </div>
              <dl className="mt-1 pl-14 text-sm">
                <div className="flex min-h-11 items-center gap-2">
                  <dt className="text-text-muted">Access Code</dt>
                  <dd>{code(m)}</dd>
                </div>
                <div>
                  <dt className="sr-only">Locations</dt>
                  <dd className="text-text-muted">{locations(m)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
