import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { ChevronLeft, Loader2, Pencil, Phone } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ActionButton, iconButton, Section, Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { CopyButton } from '@/components/customers/CopyButton'
import { useCustomer, useCustomerOrders, useCustomerQuotes, useUpdateCustomer } from '@/components/customers/useCustomers'
import { initials } from '@/components/orders/format'
import { NothingFound, OrderResults } from '@/components/orders/OrderResults'
import { cn } from '@/lib/cn'
import { ApiError } from '@/services/http'
import { CUSTOMER_NOTES_MAX_LENGTH, type Customer } from '@/types/customers'

type Tab = 'profile' | 'orders' | 'quotes'
const TABS: { value: Tab; label: string }[] = [
  { value: 'profile', label: 'Profile' },
  { value: 'orders', label: 'Orders' },
  { value: 'quotes', label: 'Quotes' },
]

const wholeDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function fieldError(error: unknown, field: string): string | undefined {
  return error instanceof ApiError ? error.fieldErrors?.[field] : undefined
}

function FormActions({ saving, onCancel }: { saving: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="ghost" onClick={onCancel} disabled={saving} className="h-11 lg:h-9">
        Cancel
      </Button>
      <Button type="submit" disabled={saving} className="h-11 lg:h-9">
        {saving ? <Loader2 size={16} className="animate-spin" /> : null}
        Save
      </Button>
    </div>
  )
}

function TextField({
  id,
  label,
  value,
  onChange,
  error,
  type = 'text',
  autoComplete,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  type?: string
  autoComplete?: string
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs tracking-widest text-text-muted uppercase">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'mt-1 block h-11 w-full rounded border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 focus:border-accent md:h-10 md:text-sm',
          error ? 'border-danger' : 'border-border',
        )}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs tracking-widest text-text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 flex flex-wrap items-center gap-x-1 text-base text-text">{children}</dd>
    </div>
  )
}

function ContactInfo({ customer }: { customer: Customer }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ name: '', phone: '', email: '' })
  const update = useUpdateCustomer(customer.id)

  function start() {
    setDraft({ name: customer.name, phone: customer.phone, email: customer.email })
    update.reset()
    setEditing(true)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    update.mutate(draft, { onSuccess: () => setEditing(false) })
  }

  return (
    <Section title="Contact Info" actions={editing ? null : <ActionButton label="Edit contact info" icon={<Pencil size={16} />} onClick={start} />}>
      {editing ? (
        <form onSubmit={submit} noValidate className="space-y-4 px-4 py-4">
          <TextField id="customer-name" label="Name" value={draft.name} onChange={(name) => setDraft((d) => ({ ...d, name }))} error={fieldError(update.error, 'name')} autoComplete="name" />
          <TextField id="customer-phone" label="Phone" type="tel" value={draft.phone} onChange={(phone) => setDraft((d) => ({ ...d, phone }))} error={fieldError(update.error, 'phone')} autoComplete="tel" />
          <TextField id="customer-email" label="Email" type="email" value={draft.email} onChange={(email) => setDraft((d) => ({ ...d, email }))} error={fieldError(update.error, 'email')} autoComplete="email" />
          {update.isError && !(update.error instanceof ApiError && update.error.fieldErrors) ? (
            <p role="alert" className="text-sm text-danger">
              {update.error instanceof ApiError ? update.error.message : "Couldn't save. Please try again."}
            </p>
          ) : null}
          <FormActions saving={update.isPending} onCancel={() => setEditing(false)} />
        </form>
      ) : (
        <dl className="space-y-4 px-4 py-4">
          <InfoRow label="Name">{customer.name}</InfoRow>
          <InfoRow label="Phone">
            <span>{customer.phone}</span>
            <CopyButton value={customer.phone} label="phone number" />
            <Tip label="Call">
              <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${customer.name}`} className={iconButton}>
                <Phone size={15} />
              </a>
            </Tip>
          </InfoRow>
          <InfoRow label="Email">
            <span className="break-all">{customer.email}</span>
            <CopyButton value={customer.email} label="email address" />
          </InfoRow>
        </dl>
      )}
    </Section>
  )
}

function Notes({ customer }: { customer: Customer }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const update = useUpdateCustomer(customer.id)

  return (
    <Section
      title="Notes"
      actions={
        editing ? null : (
          <ActionButton
            label="Edit notes"
            icon={<Pencil size={16} />}
            onClick={() => {
              setDraft(customer.notes ?? '')
              update.reset()
              setEditing(true)
            }}
          />
        )
      }
    >
      {editing ? (
        <form
          className="space-y-2 px-4 py-4"
          onSubmit={(e) => {
            e.preventDefault()
            update.mutate({ notes: draft.trim() || null }, { onSuccess: () => setEditing(false) })
          }}
        >
          <label htmlFor="customer-notes" className="sr-only">
            Notes about {customer.name}
          </label>
          <textarea
            id="customer-notes"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={CUSTOMER_NOTES_MAX_LENGTH}
            rows={4}
            autoFocus
            placeholder="Allergies, preferences, anything your team should know."
            className="block w-full resize-y rounded border border-border bg-surface px-3 py-2 text-base text-text outline-none transition-colors duration-150 focus:border-accent md:text-sm"
          />
          <p className="text-xs text-text-muted tabular">
            {draft.length}/{CUSTOMER_NOTES_MAX_LENGTH} · Staff only, not visible to the customer
          </p>
          {update.isError ? (
            <p role="alert" className="text-xs text-danger">
              {update.error instanceof ApiError ? update.error.message : "Couldn't save. Please try again."}
            </p>
          ) : null}
          <FormActions saving={update.isPending} onCancel={() => setEditing(false)} />
        </form>
      ) : (
        <p className={cn('px-4 py-3 text-sm whitespace-pre-wrap', customer.notes ? 'text-text' : 'text-text-muted')}>
          {customer.notes ?? 'No notes added yet.'}
        </p>
      )}
    </Section>
  )
}

function CustomerOrders({ id }: { id: string }) {
  const query = useCustomerOrders(id, true)
  return <OrderResults query={query} view="recent" layout="cards" showCount={false} />
}

function CustomerQuotes({ id }: { id: string }) {
  const { data, isPending, isError, refetch, isRefetching } = useCustomerQuotes(id, true)
  if (isPending) return <Skeleton className="h-40 w-full rounded" aria-label="Loading quotes" />
  if (isError && !data) {
    return (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
        <p className="text-sm font-medium text-text">Couldn't load quotes</p>
        <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
          Try again
        </Button>
      </div>
    )
  }
  // Quotes aren't designed yet, so there's never anything to list.
  return <NothingFound hint={false} />
}

const comingSoonButton =
  'h-11 rounded bg-border px-4 text-sm font-medium tracking-wide text-text-muted uppercase shadow-md aria-disabled:cursor-default lg:h-10'

export function CustomerProfile() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'profile') as Tab
  const { data, isPending, error, refetch, isRefetching } = useCustomer(id)

  let content: ReactNode
  if (isPending) {
    content = (
      <div className="space-y-6" aria-busy="true" aria-label="Loading customer">
        <div className="flex items-center gap-4">
          <Skeleton className="size-14 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
        <Skeleton className="h-48 w-full rounded" />
      </div>
    )
  } else if (!data) {
    const missing = error instanceof ApiError && error.status === 404
    content = (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-14 text-center">
        <p className="text-base font-medium text-text">{missing ? 'Customer not found' : "Couldn't load this customer"}</p>
        <p className="mt-1 text-sm text-text-muted">{missing ? 'The link may be wrong.' : 'Check your connection and try again.'}</p>
        <div className="mt-4 flex gap-2">
          {missing ? null : (
            <Button variant="secondary" onClick={() => refetch()} disabled={isRefetching}>
              Try again
            </Button>
          )}
          <Link to="/orders" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white lg:hover:bg-accent-hover">
            Go to orders
          </Link>
        </div>
      </div>
    )
  } else {
    const { customer, stats } = data
    content = (
      <div className="space-y-6">
        <header className="space-y-5">
          <div className="flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-text text-xl text-white" aria-hidden>
              {initials(customer.name)}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-[clamp(1.5rem,1.2rem+1vw,2rem)] leading-tight font-bold text-text">{customer.name}</h1>
              <p className="text-xs tracking-widest text-text-muted uppercase">
                {stats.orderCount} {stats.orderCount === 1 ? 'order' : 'orders'} • {wholeDollars.format(stats.totalSpend / 100)} spend
              </p>
            </div>
          </div>
          <div className="flex gap-4">
            <Tip label="Create order: coming soon">
              <button type="button" aria-disabled="true" className={comingSoonButton}>
                Create order
              </button>
            </Tip>
            <Tip label="Send invoice: coming soon">
              <button type="button" aria-disabled="true" className={comingSoonButton}>
                Send invoice
              </button>
            </Tip>
          </div>
        </header>

        <UnderlineTabs
          tabs={TABS}
          value={tab}
          label="Customer sections"
          onChange={(next) =>
            setParams(
              (prev) => {
                const p = new URLSearchParams(prev)
                if (next === 'profile') p.delete('tab')
                else p.set('tab', next)
                return p
              },
              { replace: true },
            )
          }
        />

        {tab === 'profile' ? (
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <ContactInfo customer={customer} />
            <Notes customer={customer} />
          </div>
        ) : tab === 'orders' ? (
          <CustomerOrders id={customer.id} />
        ) : (
          <CustomerQuotes id={customer.id} />
        )}
      </div>
    )
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded pr-3 text-sm text-text-muted transition-colors duration-150 active:bg-black/5 lg:hidden"
        >
          <ChevronLeft size={18} /> Back
        </button>
        {content}
      </div>
    </Tooltip.Provider>
  )
}
