import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Image as ImageIcon, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { AddFieldDialog } from '@/components/catalog/AddFieldDialog'
import { fieldMeta, optionPriceLabel, type FieldDef } from '@/components/catalog/fields'
import { SizeCombobox } from '@/components/catalog/SizeCombobox'
import { MultiSelect } from '@/components/invoice/MultiSelect'
import { PhotoLibraryDialog } from '@/components/invoice/PhotoLibraryDialog'
import { parseFee } from '@/components/quick-charge/types'
import { Button } from '@/components/ui/Button'
import { MonthCalendar } from '@/components/ui/MonthCalendar'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { Switch } from '@/components/ui/Switch'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { dayKeyOf } from '@/lib/time'
import { catalogListService } from '@/services/catalogListService'
import { ApiError } from '@/services/http'
import { VARIANT_NAME_MAX, type CatalogListFiltersResponse, type CatalogSizesResponse, type CatalogListItem, type CreateCatalogItemRequest, type EditableCatalogItem, type FilterOptionItem } from '@/types/catalog'

const MAX_PHOTOS = 10
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const key = () => Math.random().toString(36).slice(2, 9)
const MAX_BLACKOUT = 60
const longDay = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

interface VariantRow {
  key: string
  name: string
  price: string
}

const input = (error?: boolean) =>
  cn(
    'peer block h-14 w-full rounded border bg-surface px-3.5 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent lg:hover:border-text-faint',
    error ? 'border-danger' : 'border-border',
  )

/** Outlined text field whose label sits inside until it has a value or focus. */
function Field({ id, label, value, onChange, required, error, type = 'text', prefix, className, inputMode, placeholder }: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  required?: boolean
  error?: string | null
  type?: string
  prefix?: string
  className?: string
  inputMode?: 'decimal' | 'numeric'
  placeholder?: string
}) {
  // Money fields keep the label up so it doesn't sit on the "$" (and their 0.00 hint shows).
  const filled = Boolean(value) || type === 'date' || Boolean(prefix)
  return (
    <div className={className}>
      <div className="relative">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode={inputMode}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(input(Boolean(error)), prefix && 'pl-7', placeholder && !prefix && 'placeholder:opacity-0 focus:placeholder:opacity-100')}
        />
        {prefix ? (
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-text-muted" aria-hidden>
            {prefix}
          </span>
        ) : null}
        <label
          htmlFor={id}
          className={cn(
            'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 transition-all duration-150',
            filled ? '-top-2 text-[11px] leading-4' : 'top-1/2 -translate-y-1/2 text-base peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-4',
            error ? 'text-danger' : 'text-text-muted',
          )}
        >
          {label}
          {required ? ' *' : ''}
        </label>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** One field: "FLAVOR  SELECT FIELD • 2 OPTIONS • REQUIRED" with ⌄ (details) and ✎ (edit). */
function FieldRow({ field, onEdit, onRemove }: { field: FieldDef; onEdit: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <li className="rounded border border-border">
      <div className="flex items-center gap-1 py-1.5 pr-1.5 pl-4">
        <p className="min-w-0 flex-1 text-sm">
          <span className="mr-2 font-semibold tracking-wide text-text uppercase">{field.name}</span>
          <span className="text-[11px] tracking-widest text-text-muted uppercase">{fieldMeta(field).join(' • ')}</span>
        </p>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${open ? 'Hide' : 'Show'} ${field.name} details`}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <ChevronDown size={20} className={cn('transition-transform duration-200', open && 'rotate-180')} />
        </button>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit field ${field.name}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <Pencil size={18} />
        </button>
      </div>
      {open ? (
        <div id={id} className="space-y-3 border-t border-border-subtle px-4 py-3 text-sm">
          {field.description ? <p className="text-text-muted">{field.description}</p> : null}
          {field.kind === 'selection' ? (
            field.options.length ? (
              <ul className="divide-y divide-border-subtle">
                {field.options.map((o) => (
                  <li key={o.name} className="flex items-start justify-between gap-3 py-1.5">
                    <span>
                      <span className="block text-text">{o.name}</span>
                      {o.description ? <span className="block text-xs text-text-muted">{o.description}</span> : null}
                    </span>
                    <span className="shrink-0 text-text-muted tabular">{optionPriceLabel(o)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-text-muted">No options yet. Use ✎ to add them.</p>
            )
          ) : field.kind === 'photo' ? (
            <p className="text-text-muted">
              Up to {field.maxPhotos} photo{field.maxPhotos === 1 ? '' : 's'}
              {field.surcharge > 0 ? `, ${formatMoney(field.surcharge)} surcharge once a photo is added` : ', no surcharge'}.
            </p>
          ) : (
            <p className="text-text-muted">Up to {field.maxLength} characters.</p>
          )}
          <button
            type="button"
            onClick={onRemove}
            className="flex min-h-11 items-center gap-1.5 rounded px-2 text-sm text-danger transition-colors duration-150 active:bg-danger-tint lg:min-h-8 lg:hover:bg-danger-tint"
          >
            <Trash2 size={15} aria-hidden /> Remove field<span className="sr-only"> {field.name}</span>
          </button>
        </div>
      ) : null}
    </li>
  )
}

function SectionHeading({ title, onAdd, addLabel }: { title: string; onAdd?: () => void; addLabel?: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between">
      <h3 className="text-base font-semibold text-text">{title}</h3>
      {onAdd ? (
        <button
          type="button"
          onClick={onAdd}
          aria-label={addLabel}
          title={addLabel}
          className="flex size-11 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5"
        >
          <Plus size={22} />
        </button>
      ) : null}
    </div>
  )
}

function EmptyCard({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="rounded bg-surface px-6 py-12 text-center">
      <p className="text-lg text-text">{title}</p>
      <p className="mt-1 text-[15px] text-text-muted">{hint}</p>
    </div>
  )
}

function Collapsible({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="border-t border-border-subtle">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
      >
        <span>
          <span className="block text-[15px] font-semibold text-text">{title}</span>
          <span className="block text-sm text-text-muted">{hint}</span>
        </span>
        <ChevronDown size={20} className={cn('shrink-0 text-text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? (
        <div id={id} className="px-4 pb-5">
          {children}
        </div>
      ) : null}
    </div>
  )
}

/** "Variant Details": a size and its price. Opens for + (new) and the pencil (edit). */
function VariantDialog({
  initial,
  takenNames,
  onClose,
  onConfirm,
}: {
  initial: VariantRow | null
  takenNames: string[]
  onClose: () => void
  onConfirm: (name: string, price: string) => void
}) {
  const id = useId()
  const sizes = useQuery({ queryKey: ['catalog-list', 'sizes'], queryFn: catalogListService.sizes, staleTime: 5 * 60_000 })
  const [name, setName] = useState(initial?.name ?? '')
  const [price, setPrice] = useState(initial?.price ?? '')
  const [touched, setTouched] = useState(false)
  const queryClient = useQueryClient()
  // "+ Add “…”" in the Size box: a size only this user sees, filled in straight away.
  const newSize = useMutation({
    mutationFn: catalogListService.createSize,
    onSuccess: ({ size }) => {
      queryClient.setQueryData<CatalogSizesResponse>(['catalog-list', 'sizes'], (old) =>
        old ? { sizes: [...old.sizes, size].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }) || (a < b ? -1 : 1)) } : old,
      )
      void queryClient.invalidateQueries({ queryKey: ['catalog-list', 'sizes'] })
      setName(size)
    },
  })
  const cents = parseFee(price)
  const nameError = !name.trim() ? 'Size is required.' : name.trim().length > VARIANT_NAME_MAX ? `Keep it under ${VARIANT_NAME_MAX} characters.` : takenNames.includes(name.trim().toLowerCase()) ? 'There is already a variant with this size.' : null
  const priceError = !price.trim() ? 'Item Price is required.' : cents === null || cents === 0 ? 'Enter a price, e.g. 45.00.' : cents > 1_000_000 ? 'Enter a price up to $10,000.00.' : null

  function confirm() {
    setTouched(true)
    if (nameError || priceError) return
    onConfirm(name.trim(), (cents! / 100).toFixed(2))
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Variant Details"
      footer={
        <button
          type="button"
          onClick={confirm}
          className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:h-10 lg:hover:bg-accent-hover"
        >
          Confirm
        </button>
      }
    >
      <form
        className="space-y-5 px-6 py-6"
        onSubmit={(e) => {
          e.preventDefault()
          confirm()
        }}
      >
        <SizeCombobox
          label="Size"
          required
          value={name}
          onChange={(v) => {
            setName(v)
            newSize.reset()
          }}
          options={sizes.data?.sizes ?? []}
          loading={sizes.isPending}
          error={newSize.error ? newSize.error.message : touched ? nameError : null}
          onCreate={(size) => newSize.mutate(size)}
          creating={newSize.isPending ? newSize.variables : null}
          hint="e.g. 6-inch (6-8 servings) / Single / Set of 12 / Small / Large, etc"
        />
        <Field
          id={`${id}-price`}
          label="Item Price"
          required
          prefix="$"
          inputMode="decimal"
          placeholder="0.00"
          value={price}
          onChange={setPrice}
          error={touched ? priceError : null}
        />
        {/* Enter confirms. */}
        <button type="submit" hidden tabIndex={-1} aria-hidden />
      </form>
    </ResponsiveDialog>
  )
}

/** "Blackout Date": pick one day (today or later, not one already added). */
function BlackoutDateDialog({ taken, onClose, onSave }: { taken: string[]; onClose: () => void; onSave: (day: string) => void }) {
  const [day, setDay] = useState<string | null>(null)
  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Blackout Date"
      className="md:max-w-[444px]"
      footer={
        <button
          type="button"
          disabled={!day}
          onClick={() => day && onSave(day)}
          className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 enabled:active:bg-accent-hover disabled:cursor-not-allowed disabled:bg-border-subtle disabled:text-text-faint disabled:shadow-none lg:h-10 lg:enabled:hover:bg-accent-hover"
        >
          Save
        </button>
      }
    >
      <div className="px-6 pt-4 pb-2">
        <p className="text-sm text-text-muted">Customers won't be able to order this item for the selected date.</p>
        <div className="mt-2">
          <MonthCalendar label="Blackout date" value={day} onChange={setDay} min={dayKeyOf(new Date())} disabledDays={taken} yearPicker bordered={false} />
        </div>
      </div>
    </ResponsiveDialog>
  )
}

/** What the modal is for: a new item, changing one (⋮ → Edit), or a copy of one (⋮ → Duplicate). */
/** `draft`: Add Item from the Draft tab, where "Item is available!" starts off (it can still be turned on). */
export type ItemFormMode = { kind: 'add'; draft?: boolean } | { kind: 'edit' | 'duplicate'; id: string }

const HEADINGS: Record<ItemFormMode['kind'], string> = { add: 'Add Item', edit: 'Edit Item', duplicate: 'Duplicate Item' }

interface AddItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: ItemFormMode
  /** After a save: the item as the Catalog lists it, and whether it was an edit. */
  onSaved: (item: CatalogListItem, edited: boolean) => void
}

/** Catalog → ADD ITEM (and ⋮ → Edit / Duplicate), as a modal (full screen on phones). */
export function AddItemDialog({ open, onOpenChange, mode, onSaved }: AddItemDialogProps) {
  // Escape and ✕ ask the form first (it confirms before throwing away what's been typed).
  const requestClose = useRef<() => void>(() => onOpenChange(false))
  // Mounted only while open, so every visit starts from the item (or an empty form).
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            // An open dropdown (Category) closes first.
            if (document.activeElement?.getAttribute('aria-expanded') === 'true') return
            requestClose.current()
          }}
          onInteractOutside={(e) => e.preventDefault()}
          className={cn(
            'support-panel-in fixed z-[60] flex flex-col overflow-clip bg-bg shadow-2xl outline-none',
            'inset-0 pt-[env(safe-area-inset-top)]',
            // At least 85% of the screen wide from tablets up (a little more on tablets, where 85% would be cramped).
            'md:inset-auto md:top-1/2 md:left-1/2 md:h-[calc(100dvh-3rem)] md:w-[calc(100vw-3rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded md:pt-0 lg:w-[85vw]',
          )}
        >
          {open ? (
            mode.kind === 'add' ? (
              <AddItemForm mode={mode} onClose={() => onOpenChange(false)} onSaved={onSaved} closeRef={requestClose} />
            ) : (
              <LoadItem key={`${mode.kind}-${mode.id}`} mode={mode} onClose={() => onOpenChange(false)} onSaved={onSaved} closeRef={requestClose} />
            )
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function DialogHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-surface pr-2 pl-4 md:pl-6">
      <Dialog.Title className="text-base font-semibold text-text">{title}</Dialog.Title>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
      >
        <X size={20} />
      </button>
    </header>
  )
}

interface FormProps {
  mode: ItemFormMode
  onClose: () => void
  onSaved: (item: CatalogListItem, edited: boolean) => void
  closeRef: { current: () => void }
}

/** Edit / Duplicate: fetch the item (and the category names) before showing the form. */
function LoadItem(props: FormProps & { mode: { kind: 'edit' | 'duplicate'; id: string } }) {
  const { mode, onClose, closeRef } = props
  const item = useQuery({ queryKey: ['catalog-list', 'editable', mode.id], queryFn: () => catalogListService.editable(mode.id), gcTime: 0 })
  const filters = useQuery({ queryKey: ['catalog-list', 'filters'], queryFn: catalogListService.filters, staleTime: 5 * 60_000 })
  const ready = item.data && filters.data
  useEffect(() => {
    if (!ready) closeRef.current = onClose
  })
  if (ready) return <AddItemForm {...props} initial={item.data.item} categories={filters.data.categories} />

  const failed = item.error ?? filters.error
  return (
    <>
      <DialogHeader title={HEADINGS[mode.kind]} onClose={onClose} />
      {failed ? (
        <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-[15px] text-text">{failed instanceof ApiError ? failed.message : "Couldn't load this item."}</p>
          <Button
            variant="secondary"
            onClick={() => {
              void item.refetch()
              void filters.refetch()
            }}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className="grid flex-1 content-start gap-8 px-4 py-6 md:px-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" aria-label="Loading item" aria-busy="true">
          <div className="space-y-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-full max-w-xl" />
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      )}
    </>
  )
}

const centsText = (c: number) => (c / 100).toFixed(2)

function AddItemForm({
  mode,
  onClose,
  onSaved,
  closeRef,
  initial,
  categories: knownCategories,
}: FormProps & { initial?: EditableCatalogItem; categories?: FilterOptionItem[] }) {
  const id = useId()
  const queryClient = useQueryClient()
  const filters = useQuery({ queryKey: ['catalog-list', 'filters'], queryFn: catalogListService.filters, staleTime: 5 * 60_000 })
  // The user's categories, plus (Edit / Duplicate) the item's own ones, even if another user added them.
  const mine = filters.data?.categories ?? knownCategories ?? []
  const extra = (initial?.categories ?? []).filter((c) => !mine.some((m) => m.value === c.value))
  const categories = extra.length ? [...mine, ...extra].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })) : mine

  // Edit / Duplicate start from the item; a copy gets "(Copy)" so the two are easy to tell apart.
  const [title, setTitle] = useState(() => (initial ? (mode.kind === 'duplicate' ? `${initial.title} (Copy)`.slice(0, 80) : initial.title) : ''))
  const [categoryNames, setCategoryNames] = useState<string[]>(() =>
    (initial?.categoryIds ?? []).map((cid) => categories.find((c) => c.value === cid)?.label).filter((n): n is string => Boolean(n)),
  )
  const [description, setDescription] = useState(initial?.description ?? '')
  const [photos, setPhotos] = useState<{ id: string; name: string; url: string }[]>(initial?.photos ?? [])
  const [variants, setVariants] = useState<VariantRow[]>(() => (initial?.variants ?? []).map((v) => ({ key: key(), name: v.name, price: centsText(v.price) })))
  const [fields, setFields] = useState<FieldDef[]>(() => (initial?.fields ?? []).map((f) => ({ ...f, key: key() })))
  const [fieldDialog, setFieldDialog] = useState<{ key: string | null } | null>(null)
  const [available, setAvailable] = useState(initial?.available ?? !(mode.kind === 'add' && mode.draft))
  const [pos, setPos] = useState(initial ? initial.channels.includes('pos') : true)
  const [online, setOnline] = useState(initial ? initial.channels.includes('online') : true)
  const [taxable, setTaxable] = useState(initial?.taxable ?? false)
  const [leadTime, setLeadTime] = useState(String(initial?.rules.leadTimeHours ?? 24))
  const [from, setFrom] = useState(initial?.rules.from ?? '')
  const [to, setTo] = useState(initial?.rules.to ?? '')
  const [days, setDays] = useState<number[]>(initial?.rules.days ?? [])
  const [blackout, setBlackout] = useState<string[]>(initial?.blackoutDates ?? [])
  const [blackoutOpen, setBlackoutOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  /** Variant Details: key null = a new one. */
  const [variantDialog, setVariantDialog] = useState<{ key: string | null } | null>(null)

  const editing = mode.kind === 'edit'
  // "+ Add “…”" in the Category box: a new category, picked straight away.
  const newCategory = useMutation({
    mutationFn: catalogListService.createCategory,
    onSuccess: ({ category }) => {
      queryClient.setQueryData<CatalogListFiltersResponse>(['catalog-list', 'filters'], (old) =>
        old ? { ...old, categories: [...old.categories, { value: category.id, label: category.name }].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })) } : old,
      )
      void queryClient.invalidateQueries({ queryKey: ['catalog-list', 'filters'] })
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'categories'] })
      setCategoryNames((names) => (names.includes(category.name) || names.length >= 10 ? names : [...names, category.name]))
    },
  })

  const create = useMutation({
    mutationFn: (body: CreateCatalogItemRequest) =>
      mode.kind === 'edit' ? catalogListService.update(mode.id, body) : mode.kind === 'duplicate' ? catalogListService.duplicate(mode.id, body) : catalogListService.create(body),
    onSuccess: ({ item }) => {
      for (const k of [['catalog-list'], ['catalog'], ['dev']]) void queryClient.invalidateQueries({ queryKey: k })
      onSaved(item, editing)
      onClose()
    },
  })

  // Anything changed since the form opened? (Closing then asks before throwing it away.)
  const snapshot = JSON.stringify([title, categoryNames, description, photos.map((p) => p.id), variants.map((v) => [v.name, v.price]), fields.map(({ key: _k, ...f }) => f), available, pos, online, taxable, leadTime, from, to, days, blackout])
  const [start] = useState(snapshot)
  const dirty = snapshot !== start || mode.kind === 'duplicate'
  function requestClose() {
    if (dirty && !create.isPending) setConfirmDiscard(true)
    else onClose()
  }
  useEffect(() => {
    closeRef.current = requestClose
  })

  // ── Validation ──
  const lead = /^\d+$/.test(leadTime) ? Number(leadTime) : NaN
  const emptyField = fields.find((f) => f.kind === 'selection' && f.options.length === 0)
  // A picked category that's no longer in the list (e.g. removed meanwhile) can't be sent.
  const goneCategory = categoryNames.find((n) => !categories.some((c) => c.label === n))
  const problems = [
    !title.trim() && 'Title is required.',
    categoryNames.length === 0 && 'Choose at least one category.',
    goneCategory && `The category “${goneCategory}” no longer exists. Remove it and pick another.`,
    variants.length === 0 && 'Add at least one variant with its price (Variant Pricing +).',
    emptyField && `Add options to ${emptyField.name} (✎), or remove the field.`,
    !pos && !online && 'Turn on at least one channel.',
    (Number.isNaN(lead) || lead > 720) && 'Lead time must be 0 to 720 hours.',
    from && to && to < from && 'The end date must be on or after the start date.',
  ].filter(Boolean) as string[]
  // As in the design: SAVE ITEM wakes up once the basics are there; the rest is checked on save.
  const basicsDone = Boolean(title.trim()) && categoryNames.length > 0 && variants.length > 0

  function save() {
    setTouched(true)
    if (problems.length) return
    create.mutate({
      title: title.trim(),
      description: description.trim(),
      categoryIds: categoryNames.map((n) => categories.find((c) => c.label === n)!.value),
      photoIds: photos.map((p) => p.id),
      variants: variants.map((v) => ({ name: v.name.trim(), price: parseFee(v.price)! })),
      fields: fields.map(({ key: _key, ...f }) => f),
      available,
      channels: [...(pos ? ['pos' as const] : []), ...(online ? ['online' as const] : [])],
      taxable,
      rules: { leadTimeHours: lead, from: from || null, to: to || null, days },
      blackoutDates: blackout,
    })
  }

  const newest = photos[photos.length - 1]
  const serverError = create.error instanceof ApiError ? create.error.message : create.error ? "Couldn't save the item. Try again." : null

  return (
    <>
      <DialogHeader title={HEADINGS[mode.kind]} onClose={requestClose} />

      {/* Wide screens: details, pricing and fields on the left, settings beside them. */}
      <div className="scroll-soft grid min-h-0 flex-1 content-start gap-8 py-6 pr-4 pl-4 md:pr-6 md:pl-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start">
        <div className="min-w-0 space-y-8">
          {/* ── Item details ── */}
          <section aria-labelledby={`${id}-details`} className="space-y-4">
            <div>
              <h2 id={`${id}-details`} className="text-lg font-semibold text-text">
                Item Details
              </h2>
              <p className="mt-1 text-[15px] leading-6 text-text-muted">
                Add title, description, photos. Add multiple size / price variants. Create custom fields like flavor, add surcharge to premium options. Control availability by channel.
              </p>
            </div>
            <div className="space-y-6 rounded bg-surface p-4">
              <div className="grid gap-6 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
                <div className="overflow-hidden rounded bg-border-subtle">
                  <button
                    type="button"
                    onClick={() => setLibraryOpen(true)}
                    aria-label={newest ? `Add photos (${photos.length} added)` : 'Add photos'}
                    className="relative flex aspect-square w-full items-center justify-center transition-colors duration-150 active:bg-border lg:hover:bg-border"
                  >
                    {newest ? (
                      <img src={newest.url} alt={newest.name} className="size-full object-cover" />
                    ) : (
                      <ImageIcon className="size-1/2 text-text-faint" strokeWidth={1.25} aria-hidden />
                    )}
                    {photos.length > 1 ? (
                      <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-info text-xs font-medium text-white tabular" aria-hidden>
                        {photos.length}
                      </span>
                    ) : null}
                  </button>
                  <div className="flex">
                    <button
                      type="button"
                      // Stays on at the limit: the photo screen opens with them checked, to swap or untick some.
                      onClick={() => setLibraryOpen(true)}
                      className="flex h-11 flex-1 items-center justify-center text-xs font-medium tracking-widest text-text uppercase transition-colors duration-150 active:bg-border disabled:text-text-faint lg:hover:enabled:bg-border"
                    >
                      Add photos
                    </button>
                    {photos.length ? (
                      <button
                        type="button"
                        onClick={() => setPhotos([])}
                        aria-label="Remove all photos"
                        title="Remove all photos"
                        className="flex size-11 items-center justify-center text-text-muted transition-colors duration-150 active:bg-border lg:hover:bg-border lg:hover:text-text"
                      >
                        <Trash2 size={18} />
                      </button>
                    ) : null}
                  </div>
                </div>
                <div className="space-y-6">
                  <Field id={`${id}-title`} label="Title" required value={title} onChange={setTitle} error={touched && !title.trim() ? 'Title is required.' : null} />
                  <div>
                    <MultiSelect
                      label="Category *"
                      options={categories.map((c) => c.label)}
                      value={categoryNames}
                      onChange={setCategoryNames}
                      max={10}
                      loading={filters.isPending}
                      placeholder="Search or add a category"
                      onCreate={(name) => newCategory.mutate(name)}
                      creating={newCategory.isPending ? newCategory.variables : null}
                    />
                    <p
                      role={newCategory.isError ? 'alert' : undefined}
                      className={cn('mt-1 px-3.5 text-xs', newCategory.isError || (touched && categoryNames.length === 0) ? 'text-danger' : 'text-text-muted')}
                    >
                      {newCategory.isError
                        ? newCategory.error instanceof ApiError
                          ? newCategory.error.message
                          : "Couldn't add the category. Please try again."
                        : touched && categoryNames.length === 0
                        ? 'Choose at least one category.'
                        : 'Choose item type (e.g. Cakes), occasion (e.g. Thanksgiving) or dietary (e.g. Vegan) to show item in selected categories.'}
                    </p>
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor={`${id}-description`} className="sr-only">
                  Description
                </label>
                <textarea
                  id={`${id}-description`}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={1000}
                  placeholder="Enter text here.."
                  className="block w-full resize-y rounded border border-border bg-surface px-3.5 py-3.5 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent lg:hover:border-text-faint"
                />
              </div>
            </div>
          </section>

          {/* ── Variant pricing ── */}
          <section aria-labelledby={`${id}-variants`} className="space-y-2">
            <div id={`${id}-variants`}>
              <SectionHeading title="Variant Pricing" addLabel="Add variant" onAdd={() => setVariantDialog({ key: null })} />
            </div>
            {variants.length === 0 ? (
              <EmptyCard title="Add Variant" hint="Click + to add one or more variants" />
            ) : (
              <ul className="divide-y divide-border-subtle rounded bg-surface" aria-label="Variants">
                {variants.map((v) => (
                  <li key={v.key} className="flex items-center gap-2 py-2 pr-2 pl-4">
                    <span className="min-w-0 flex-1 text-[15px] text-text">{v.name}</span>
                    <span className="text-[15px] text-text tabular">{formatMoney(parseFee(v.price) ?? 0)}</span>
                    <button
                      type="button"
                      onClick={() => setVariantDialog({ key: v.key })}
                      aria-label={`Edit variant ${v.name}`}
                      className="ml-2 flex size-11 items-center justify-center rounded-full text-accent transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setVariants((all) => all.filter((x) => x.key !== v.key))}
                      aria-label={`Remove variant ${v.name}`}
                      className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {touched && variants.length === 0 ? <p className="text-sm text-danger">Add at least one variant with its price.</p> : null}
          </section>

          {/* ── Fields ── */}
          <section aria-labelledby={`${id}-fields`} className="space-y-2">
            <div id={`${id}-fields`}>
              <SectionHeading title="Fields" addLabel="Add field" onAdd={() => setFieldDialog({ key: null })} />
            </div>
            {fields.length === 0 ? (
              <EmptyCard title="Add Options" hint="Click + to add options like flavor, filling, etc" />
            ) : (
              <ul className="space-y-4 rounded bg-surface p-4" aria-label="Fields">
                {fields.map((f) => (
                  <FieldRow key={f.key} field={f} onEdit={() => setFieldDialog({ key: f.key })} onRemove={() => setFields((all) => all.filter((x) => x.key !== f.key))} />
                ))}
              </ul>
            )}
          </section>

        </div>

        {/* ── Settings ── */}
        <section aria-labelledby={`${id}-settings`} className="space-y-2">
          <h3 id={`${id}-settings`} className="text-base font-semibold text-text">
            Settings
          </h3>
          <div className="rounded bg-surface">
            <div className="px-4 pt-5 pb-4">
              <h4 className="text-[15px] font-semibold text-text">Availability</h4>
              <Switch checked={available} onChange={setAvailable}>
                Item is available!
              </Switch>
              {!available ? <p className="text-xs text-text-muted">It will be saved under Draft and won&apos;t be offered for sale.</p> : null}
            </div>
            <div className="border-t border-border-subtle px-4 pt-5 pb-4">
              <h4 className="text-[15px] font-semibold text-text">Channel</h4>
              <p className="text-sm text-text-muted">Set Item availability by channel</p>
              <div className="mt-2">
                <Switch checked={pos} onChange={setPos}>
                  POS
                </Switch>
                <Switch checked={online} onChange={setOnline}>
                  Online Store
                </Switch>
              </div>
              {touched && !pos && !online ? <p className="text-sm text-danger">Turn on at least one channel.</p> : null}
            </div>
            <div className="border-t border-border-subtle px-4 pt-5 pb-4">
              <h4 className="text-[15px] font-semibold text-text">Sales Tax</h4>
              <p className="text-sm text-text-muted">Control whether sales tax applies to this item</p>
              <div className="mt-2">
                <Switch checked={taxable} onChange={setTaxable}>
                  Collect sales tax
                </Switch>
              </div>
            </div>
            <Collapsible title="Availability Rules" hint="Limit item availability by lead time, date range & days of week">
              <div className="space-y-6 pt-2">
                <Field
                  id={`${id}-lead`}
                  label="Lead time (hours)"
                  inputMode="numeric"
                  className="max-w-56"
                  value={leadTime}
                  onChange={(v) => setLeadTime(v.replace(/\D/g, '').slice(0, 3))}
                  error={touched && (Number.isNaN(lead) || lead > 720) ? 'Enter 0 to 720.' : null}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id={`${id}-from`} label="Available from" type="date" value={from} onChange={setFrom} />
                  <Field id={`${id}-to`} label="Available until" type="date" value={to} onChange={setTo} error={touched && from && to && to < from ? 'Must be on or after the start date.' : null} />
                </div>
                <fieldset>
                  <legend className="text-sm text-text-muted">Days of week it can be ordered for (none picked = every day)</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {DAYS.map((d, n) => {
                      const on = days.includes(n)
                      return (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setDays((all) => (on ? all.filter((x) => x !== n) : [...all, n].sort()))}
                          className={cn(
                            'h-11 min-w-12 rounded-full border px-3 text-sm transition-colors duration-150 lg:h-9',
                            on ? 'border-accent bg-accent text-white' : 'border-border bg-surface text-text active:bg-black/5 lg:hover:bg-bg',
                          )}
                        >
                          {d}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              </div>
            </Collapsible>
            <Collapsible title="Blackout Dates" hint="Make this item unavailable on specific dates. Exceptions to your availability rules.">
              {blackout.length ? (
                <ul className="space-y-1" aria-label="Blackout dates">
                  {blackout.map((d) => (
                    <li key={d} className="flex items-center justify-between gap-3 py-1">
                      <span>
                        <span className="block text-[15px] font-semibold text-text">{longDay.format(new Date(`${d}T12:00:00`))}</span>
                        <span className="block text-[15px] text-danger">Unavailable</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setBlackout((all) => all.filter((x) => x !== d))}
                        aria-label={`Remove blackout date ${longDay.format(new Date(`${d}T12:00:00`))}`}
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
                      >
                        <Trash2 size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <button
                type="button"
                disabled={blackout.length >= MAX_BLACKOUT}
                onClick={() => setBlackoutOpen(true)}
                className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded border border-accent text-sm font-medium tracking-wide text-accent uppercase transition-colors duration-150 enabled:active:bg-accent/10 disabled:cursor-not-allowed disabled:border-border disabled:text-text-faint lg:h-9 lg:enabled:hover:bg-accent/5"
              >
                <Plus size={18} aria-hidden />
                Add new date
              </button>
              {blackout.length >= MAX_BLACKOUT ? <p className="mt-1 text-xs text-text-muted">Up to {MAX_BLACKOUT} blackout dates.</p> : null}
            </Collapsible>
          </div>
        </section>
      </div>

      <footer className="shrink-0 space-y-2 border-t border-border-subtle bg-surface px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:px-8">
        {touched && problems.length ? (
          <p role="alert" className="text-sm text-danger">
            {problems[0]}
          </p>
        ) : serverError ? (
          <p role="alert" className="text-sm text-danger">
            {serverError}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={requestClose}
            className="h-11 rounded border border-border bg-surface text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/5 lg:h-10 lg:hover:bg-bg"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!basicsDone || create.isPending}
            className="flex h-11 items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none lg:h-10 lg:hover:enabled:bg-accent-hover"
          >
            {create.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
            Save item
          </button>
        </div>
      </footer>

      <PhotoLibraryDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        max={MAX_PHOTOS}
        // The item's photos open checked; Attach keeps exactly the ticked ones.
        selected={photos}
        onAttach={(picked) => {
          setPhotos(picked.slice(0, MAX_PHOTOS).map((p) => ({ id: p.id, name: p.name, url: p.url })))
          setLibraryOpen(false)
        }}
      />
      {fieldDialog ? (
        <AddFieldDialog
          initial={fields.find((f) => f.key === fieldDialog.key) ?? null}
          takenNames={fields.filter((f) => f.key !== fieldDialog.key).map((f) => f.name.toLowerCase())}
          hasPhotoField={fields.some((f) => f.kind === 'photo' && f.key !== fieldDialog.key)}
          onClose={() => setFieldDialog(null)}
          onSave={(field) => {
            setFields((all) => (all.some((f) => f.key === field.key) ? all.map((f) => (f.key === field.key ? field : f)) : [...all, field]))
            setFieldDialog(null)
          }}
        />
      ) : null}
      {variantDialog ? (
        <VariantDialog
          initial={variants.find((v) => v.key === variantDialog.key) ?? null}
          takenNames={variants.filter((v) => v.key !== variantDialog.key).map((v) => v.name.trim().toLowerCase())}
          onClose={() => setVariantDialog(null)}
          onConfirm={(name, price) => {
            setVariants((all) =>
              variantDialog.key ? all.map((x) => (x.key === variantDialog.key ? { ...x, name, price } : x)) : [...all, { key: key(), name, price }],
            )
            setVariantDialog(null)
          }}
        />
      ) : null}
      {blackoutOpen ? (
        <BlackoutDateDialog
          taken={blackout}
          onClose={() => setBlackoutOpen(false)}
          onSave={(day) => {
            setBlackout((all) => [...all, day].sort())
            setBlackoutOpen(false)
          }}
        />
      ) : null}
      <ResponsiveDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={editing ? 'Discard your changes?' : 'Discard this item?'}
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" className="h-11" onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </Button>
            <Button className="h-11" onClick={onClose}>
              Discard
            </Button>
          </div>
        }
      >
        <p className="px-6 py-6 text-[15px] text-text-muted">{editing ? 'Your changes to this item will be lost.' : 'What you\'ve entered for this item will be lost.'}</p>
      </ResponsiveDialog>
    </>
  )
}
