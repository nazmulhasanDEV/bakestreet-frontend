import { useEffect, useId, useState, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowLeft, Check, ChevronDown, CircleAlert, Image as ImageIcon, Info, List, ListPlus, Settings, X } from 'lucide-react'
import { PhotoGallery } from '@/components/invoice/PhotoGallery'
import { PhotoLibraryDialog } from '@/components/invoice/PhotoLibraryDialog'
import { MultiSelect } from '@/components/invoice/MultiSelect'
import { useCustomItemTags, useItemTypes } from '@/components/invoice/useCatalog'
import { CUSTOM_ITEM_ID, type InvoiceLine, type LinePhoto } from '@/components/invoice/draft'
import { parseFee } from '@/components/quick-charge/types'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { FullScreenLayer } from '@/components/ui/FullScreenLayer'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'

const MAX_QTY = 999
const MAX_PRICE = 1_000_000 // cents
const MAX_PHOTOS = 10
/** The most a custom option ("Add Custom Size") can add, in cents (as the server). */
const MAX_CUSTOM_OPTION = 100_000
const MAX_TAGS = 10
const MAX_NOTE = 500
const MAX_INSCRIPTION = 60
const NOTE_HELP =
  'These notes are shown to customer. Use it to describe decor (edible image, ruffles, sugar flowers..), toppers (edible 3D figures, toys, cake toppers..) and anything else the customer should know about this item.'
const PHOTO_LABEL = 'Photo'
const DEFAULT_NAME = 'Custom Item'
/** Variant options on a custom line are keyed by the variant's name. */
const variantGroupId = (name: string) => `variant:${name}`
/** "Choose a size.", "Choose an icing." */
const chooseA = (name: string) => `Choose ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}.`

type Tab = 'options' | 'notes'

interface CustomItemScreenProps {
  /** Editing a custom line already on the invoice. */
  line?: InvoiceLine
  onClose: () => void
  onSave: (line: Omit<InvoiceLine, 'id'>) => void
  /** Editing only: quantity 0 removes the line. */
  onRemove?: () => void
  /**
   * "Add Quote" on a quote request: the request's summary in the header instead of the title, its photo instead of
   * the photo picker, a first item type already chosen, and the save in progress / its error.
   */
  quote?: {
    heading: ReactNode
    title: string
    photo: { url: string; alt: string } | null
    defaultType: string
    /** Quantities up to this. */
    maxQty: number
    /** The notes box starts with this, e.g. 'We can accommodate your request "…"'. */
    noteStart?: string
    busy: boolean
    error: string | null
  }
}

/**
 * A field that picks from a list, or (after pressing the list-plus icon) takes your own text. Once filled, the icon
 * becomes ✕ to clear it. Used for Item Type and for each variant (Size, Flavor…). The list opens as a menu under the
 * field (the same menu everywhere); with `groups` (Cake sizes) chips on top filter it (All, 1-Tier … Smash) and each
 * row shows `details` under it ("2-Tier • 40 Servings").
 */
function PickOrType({
  id,
  label,
  options,
  prices,
  groups,
  details,
  value,
  onChange,
  loading,
  describedBy,
  error,
  surface = 'bg-surface',
  onCustom,
  customAmount,
}: {
  id: string
  label: string
  options: string[]
  /** Extra per item for some options, shown as "Lemon (+$0.28)". */
  prices?: Record<string, number>
  groups?: Record<string, string>
  details?: Record<string, string>
  value: string
  onChange: (value: string) => void
  loading?: boolean
  describedBy?: string
  error?: string | null
  /** Background behind the label notch. */
  surface?: string
  /** The list-plus icon opens "Add Custom {label}" (variants) instead of turning the field into a text box (Item Type). */
  onCustom?: () => void
  /** What a custom value adds, shown after it like a list price. */
  customAmount?: number
}) {
  // A saved value that isn't in the list was typed by hand.
  const [typing, setTyping] = useState(!onCustom && Boolean(value) && !loading && !options.includes(value))
  const [open, setOpen] = useState(false)
  const [group, setGroup] = useState<string | null>(null)
  const chips = groups ? [...new Set(options.map((o) => groups[o]).filter((g): g is string => Boolean(g)))].sort((x, y) => x.localeCompare(y, 'en', { numeric: true })) : []
  const shown = group && groups ? options.filter((o) => groups[o] === group) : options
  // The server sends {} when a field has no second lines.
  const twoLines = Boolean(details && Object.keys(details).length)
  const filled = Boolean(value)
  const extraOf = (o: string) => (options.includes(o) ? prices?.[o] : customAmount)
  const shownValue = (o: string) => (extraOf(o) ? `${o} (+${formatMoney(extraOf(o)!)})` : o)
  const control = cn(
    'block h-14 w-full rounded border pr-12 pl-3.5 text-left text-base text-text outline-none transition-colors duration-150 focus:border-accent lg:hover:border-text-faint',
    surface,
    error ? 'border-danger' : open ? 'border-accent' : 'border-border',
  )
  const chip = (on: boolean) =>
    cn(
      'flex min-h-9 shrink-0 items-center rounded-full border px-2.5 text-sm whitespace-nowrap transition-colors duration-150 max-lg:min-h-11',
      on ? 'border-accent bg-accent text-white' : 'border-text-faint text-text active:bg-black/10 lg:hover:bg-black/5',
    )

  return (
    <div>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <div className="relative">
          {typing ? (
            <input
              id={id}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              maxLength={80}
              autoFocus={!value}
              autoComplete="off"
              aria-describedby={error ? `${id}-error` : describedBy}
              aria-invalid={Boolean(error)}
              className={control}
            />
          ) : (
            <Popover.Trigger asChild>
              <button
                id={id}
                type="button"
                disabled={loading}
                aria-haspopup="listbox"
                aria-label={`${label}${filled ? `: ${value}` : ''}`}
                aria-describedby={error ? `${id}-error` : describedBy}
                aria-invalid={Boolean(error)}
                className={cn(control, 'cursor-pointer truncate disabled:cursor-progress')}
              >
                {value ? shownValue(value) : null}
              </button>
            </Popover.Trigger>
          )}
          <span
            className={cn(
              'pointer-events-none absolute left-2.5 z-10 px-1 transition-all duration-150',
              surface,
              filled || typing || open ? '-top-2 text-[11px] leading-4 text-text-muted' : 'top-1/2 -translate-y-1/2 text-base text-text-muted',
              error && 'text-danger',
            )}
            aria-hidden
          >
            {typing ? `${label} (your own)` : label}
          </span>
          <button
            type="button"
            onClick={() => {
              if (filled) {
                onChange('')
                setTyping(false)
              } else if (onCustom) onCustom()
              else setTyping((t) => !t)
            }}
            aria-label={filled ? `Clear ${label}` : typing ? `Choose ${label} from the list` : `Enter your own ${label}`}
            title={filled ? 'Clear' : typing ? 'Choose from the list' : `Enter your own ${label.toLowerCase()}`}
            className="absolute top-1/2 right-1 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
          >
            {filled ? <X size={20} /> : typing ? <List size={20} /> : <ListPlus size={20} />}
          </button>
        </div>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className="z-[60] flex max-h-[min(25rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] flex-col overflow-hidden rounded bg-surface shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)] outline-none"
          >
            {chips.length ? (
              <div
                role="group"
                aria-label={`Filter ${label.toLowerCase()}s`}
                className="flex shrink-0 gap-x-3 gap-y-2 overflow-x-auto border-b border-border-subtle px-4 py-3 max-md:[scrollbar-width:none] md:flex-wrap md:py-4"
              >
                <button type="button" aria-pressed={group === null} onClick={() => setGroup(null)} className={chip(group === null)}>
                  All
                </button>
                {chips.map((g) => (
                  <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={chip(group === g)}>
                    {g}
                  </button>
                ))}
              </div>
            ) : null}
            <ul role="listbox" aria-label={label} className={cn('min-h-0 flex-1 overflow-y-auto', !twoLines && 'py-2')}>
              {shown.map((o) => (
                <li key={o} role="option" aria-selected={o === value} className={cn(twoLines && 'border-b border-border-subtle last:border-b-0')}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(o)
                      setOpen(false)
                    }}
                    className={cn(
                      'block min-h-11 w-full px-4 text-left transition-colors duration-150 active:bg-black/10 lg:min-h-10 lg:hover:bg-black/5',
                      twoLines ? 'py-2.5' : 'py-2',
                      o === value && 'bg-accent-tint',
                    )}
                  >
                    <span className="block text-base text-text">{shownValue(o)}</span>
                    {details?.[o] ? <span className="block text-sm text-text-muted">{details[o]}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** "Add Custom Size": a value that isn't in the list, and what it adds to the price (optional). Item Type has no price. */
function CustomOptionDialog({
  label,
  open,
  onOpenChange,
  onAdd,
  withAmount = true,
}: {
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (name: string, amount: number) => void
  withAmount?: boolean
}) {
  const id = useId()
  const [name, setName] = useState('')
  const [amountText, setAmountText] = useState('')
  const amount = amountText.trim() ? parseFee(amountText) : 0
  const amountProblem = amount === null ? 'Enter an amount, e.g. 5.00.' : amount > MAX_CUSTOM_OPTION ? `Enter an amount up to ${formatMoney(MAX_CUSTOM_OPTION)}.` : null
  const ready = Boolean(name.trim()) && !amountProblem
  const field = 'peer h-14 w-full rounded border border-border bg-surface px-3.5 text-base text-text outline-none transition-colors duration-150 focus:border-accent lg:hover:border-text-faint'
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (!o) {
          setName('')
          setAmountText('')
        }
      }}
      title={`Add Custom ${label}`}
      className="md:max-w-[660px]"
      footer={
        <div className="p-3">
          <button
            type="button"
            disabled={!ready}
            onClick={() => {
              onAdd(name.trim().replace(/\s+/g, ' '), amount ?? 0)
              setName('')
              setAmountText('')
            }}
            className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border-subtle disabled:text-text-faint disabled:shadow-none lg:hover:enabled:bg-accent-hover"
          >
            {withAmount ? 'Add option' : 'Add item type'}
          </button>
        </div>
      }
    >
      <div className="space-y-6 px-6 pt-5 pb-6">
        <p className="text-base leading-relaxed text-text-muted">
          Custom option allows you to enter a value that&apos;s not included in your standard list of options. If you plan to use a custom item type often, use Online Chat to request
          it to be added to your catalog.
        </p>
        <div className="relative">
          <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder=" " autoFocus autoComplete="off" className={field} />
          <label
            htmlFor={`${id}-name`}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 bg-surface px-1 text-base text-text-muted transition-all duration-150 peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-4 peer-[:not(:placeholder-shown)]:-top-2 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:leading-4"
          >
            Name <span aria-hidden>*</span>
          </label>
        </div>
        {withAmount ? (
          <div>
            <div className="relative">
              <label htmlFor={`${id}-amount`} className="absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4 text-text-muted">
                Amount (optional)
              </label>
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg text-text-muted" aria-hidden>
                $
              </span>
              <input
                id={`${id}-amount`}
                inputMode="decimal"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                aria-invalid={Boolean(amountProblem)}
                aria-describedby={amountProblem ? `${id}-amount-error` : undefined}
                className={cn(field, 'pl-8 tabular', amountProblem && 'border-danger')}
              />
            </div>
            {amountProblem ? (
              <p id={`${id}-amount-error`} className="mt-1 text-xs text-danger">
                {amountProblem}
              </p>
            ) : null}
          </div>
        ) : null}
        {label === 'Size' ? (
          <p className="flex gap-3 rounded bg-info-tint px-4 py-3 text-sm leading-relaxed text-info">
            <Info size={20} className="mt-0.5 shrink-0" aria-hidden />
            Please note that any size-specific variant options (e.g. availability, surcharge, etc) will not apply to custom sizes. The variant options will fallback to the default
            options. Be sure to check all variant selections to ensure accuracy.
          </p>
        ) : null}
      </div>
    </ResponsiveDialog>
  )
}

/** Several values ticked from a list (Dietary); kept as "Eggless, Vegan". Nothing ticked is fine. */
const LIST_SEPARATOR = ', '

function CheckList({ id, label, options, value, onChange }: { id: string; label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false)
  const picked = value ? value.split(LIST_SEPARATOR) : []
  const filled = picked.length > 0
  function toggle(option: string) {
    const next = picked.includes(option) ? picked.filter((p) => p !== option) : [...picked, option]
    // Keep the list's own order.
    onChange(options.filter((o) => next.includes(o)).join(LIST_SEPARATOR))
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            aria-haspopup="listbox"
            aria-label={`${label}${filled ? `: ${value}` : ''}`}
            className={cn(
              'block h-14 w-full cursor-pointer truncate rounded border bg-surface pr-12 pl-3.5 text-left text-base text-text outline-none transition-colors duration-150 focus-visible:border-accent lg:hover:border-text-faint',
              open ? 'border-accent' : 'border-border',
            )}
          >
            {value}
          </button>
        </Popover.Trigger>
        <span
          className={cn(
            'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 text-text-muted transition-all duration-150',
            filled || open ? '-top-2 text-[11px] leading-4' : 'top-1/2 -translate-y-1/2 text-base',
          )}
          aria-hidden
        >
          {label}
        </span>
        {filled ? (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={`Clear ${label}`}
            title="Clear"
            className="absolute top-1/2 right-1 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
          >
            <X size={20} />
          </button>
        ) : null}
      </div>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className="z-[60] max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded bg-surface py-2 shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)] outline-none"
        >
          <div role="group" aria-label={label}>
            {options.map((o) => (
              <label key={o} className="flex min-h-11 cursor-pointer items-center gap-4 px-4 text-base text-text transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5">
                <input type="checkbox" checked={picked.includes(o)} onChange={() => toggle(o)} className="size-[18px] shrink-0 cursor-pointer accent-accent" />
                {o}
              </label>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Card({ title, children, defaultOpen = true }: { title?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  if (!title) return <div className="rounded bg-surface px-4 py-6">{children}</div>
  return (
    <section aria-labelledby={id} className="rounded bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-16 w-full items-center justify-between gap-3 rounded px-4 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
      >
        <h2 id={id} className="flex items-center gap-2 text-base text-text">
          {title}
        </h2>
        <ChevronDown size={20} className={cn('text-text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? <div className="px-4 pb-6">{children}</div> : null}
    </section>
  )
}

/** "+ Custom item": something not in the catalog, priced by hand. Full-screen. */
export function CustomItemScreen({ line, onClose, onSave, onRemove, quote }: CustomItemScreenProps) {
  const id = useId()
  const types = useItemTypes()
  const tagOptions = useCustomItemTags()
  const editing = Boolean(line)

  const [typeName, setTypeName] = useState(line && line.name !== DEFAULT_NAME ? line.name : (quote?.defaultType ?? ''))
  const [variants, setVariants] = useState<Record<string, string>>(() => Object.fromEntries((line?.options ?? []).map((o) => [o.groupName, o.name])))
  const [note, setNote] = useState(line?.notes.specialRequest ?? quote?.noteStart ?? '')
  const [inscription, setInscription] = useState(line?.notes.inscription ?? '')
  const [moreHelp, setMoreHelp] = useState(false)
  const [tags, setTags] = useState<string[]>(line?.custom?.tags ?? [])
  // "Add Custom Size": which variant's window is open, and what each custom value adds.
  const [customFor, setCustomFor] = useState<string | null>(null)
  const [customTypeOpen, setCustomTypeOpen] = useState(false)
  const [customAmounts, setCustomAmounts] = useState<Record<string, number>>(() => Object.fromEntries((line?.options ?? []).map((o) => [o.groupName, o.price])))
  const [taxable, setTaxable] = useState(line?.taxable ?? false)
  const [tab, setTab] = useState<Tab>('options')
  const [priceText, setPriceText] = useState(line?.custom ? (line.custom.price / 100).toFixed(2) : '')
  const [qtyText, setQtyText] = useState(String(line?.quantity ?? 1))
  const [photos, setPhotos] = useState<LinePhoto[]>(line?.photos ?? [])
  const [touched, setTouched] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)

  const typeList = types.data?.types ?? []
  const type = typeList.find((t) => t.name === typeName)
  // A type typed by hand has no variants to ask about.
  const typeVariants = type?.variants ?? []
  const chosen = Boolean(typeName.trim())
  // A tick-list (Dietary) can be left empty.
  const variantsDone = typeVariants.every((v) => v.multiple || variants[v.name]?.trim())

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const price = parseFee(priceText)
  const qty = /^\d+$/.test(qtyText) ? Number(qtyText) : NaN
  const minQty = editing ? 0 : 1
  const maxQty = quote?.maxQty ?? MAX_QTY
  const removing = editing && qty === 0
  const missingVariant = typeVariants.find((v) => !v.multiple && !variants[v.name]?.trim())
  const problem = removing
    ? null
    : !priceText.trim()
      ? 'Item Price is required'
      : price === null || price === 0
        ? 'Enter a price, e.g. 24.50.'
        : price > MAX_PRICE
          ? `Enter a price up to ${formatMoney(MAX_PRICE)}.`
          : Number.isNaN(qty) || qty < minQty || qty > maxQty
            ? `Enter a quantity from ${minQty} to ${maxQty}.`
            : typeName.trim().length > 80
              ? 'Keep the item type under 80 characters.'
              : missingVariant
                ? chooseA(missingVariant.name)
                : null
  const shown = touched ? problem : null
  const priceInvalid = Boolean(shown) && (!priceText.trim() || price === null || price === 0 || (price ?? 0) > MAX_PRICE)

  function pickType(name: string) {
    setTypeName(name)
    setVariants({})
    setTab('options')
  }

  function save() {
    if (quote?.busy) return
    setTouched(true)
    if (removing) return onRemove?.()
    if (problem) {
      if (missingVariant) setTab('options')
      return
    }
    onSave({
      itemId: CUSTOM_ITEM_ID,
      name: typeName.trim() || DEFAULT_NAME,
      // The newest photo doubles as the line's thumbnail.
      imageUrl: photos[photos.length - 1]?.url ?? null,
      quantity: qty,
      options: typeVariants
        .filter((v) => variants[v.name]?.trim())
        .map((v) => {
          const value = variants[v.name]!.trim()
          // A choice from the list may add to the price; one typed by hand adds nothing.
          // A choice from the list costs what the list says; a custom one what was typed in "Add Custom …".
          const price = v.values.includes(value) ? (v.prices?.[value] ?? 0) : (customAmounts[v.name] ?? 0)
          return { groupId: variantGroupId(v.name), groupName: v.name, choiceId: null, name: value, price }
        }),
      notes: { specialRequest: note.trim(), inscription: inscription.trim() },
      photos,
      taxable,
      custom: { price: price!, tags },
    })
  }

  const priceField = (fieldId: string, className?: string) => (
    <div className={cn('relative', className)}>
      <label htmlFor={fieldId} className="absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4 text-text-muted">
        Item Price <span aria-hidden>*</span>
      </label>
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-lg text-text-muted" aria-hidden>
        $
      </span>
      <input
        id={fieldId}
        inputMode="decimal"
        value={priceText}
        onChange={(e) => setPriceText(e.target.value)}
        aria-invalid={priceInvalid}
        aria-describedby={shown ? `${id}-problem` : undefined}
        className={cn(
          'h-14 w-full rounded border bg-surface pr-3 pl-7 text-lg text-text tabular outline-none transition-colors duration-150 focus:border-accent',
          priceInvalid ? 'border-danger' : 'border-border',
        )}
      />
    </div>
  )

  const qtyField = (fieldId: string) => (
    <div className="flex h-14 w-16 shrink-0 flex-col justify-center rounded border border-border bg-surface px-2">
      <label htmlFor={fieldId} className="text-[10px] tracking-widest text-text-muted uppercase">
        Qty
      </label>
      <input
        id={fieldId}
        inputMode="numeric"
        value={qtyText}
        onChange={(e) => setQtyText(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onFocus={(e) => e.target.select()}
        className="w-full bg-transparent text-xl font-medium text-text tabular outline-none"
      />
    </div>
  )

  const saveButton = (className: string) => (
    <button
      type="button"
      onClick={save}
      aria-busy={quote?.busy || undefined}
      className={cn(
        'flex items-center justify-center gap-2 rounded bg-accent px-6 text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:hover:bg-accent-hover',
        className,
      )}
    >
      {removing ? 'Remove' : quote?.busy ? 'Saving…' : 'Save'} {removing || quote?.busy ? null : <Check size={18} aria-hidden />}
    </button>
  )

  const newest = photos[photos.length - 1]
  const typeField = (
    <PickOrType
      key={types.data ? 'loaded' : 'loading'}
      id={`${id}-type`}
      label="Item Type"
      options={typeList.map((t) => t.name)}
      value={typeName}
      onChange={pickType}
      loading={types.isPending && !types.data}
      describedBy={chosen ? undefined : `${id}-type-hint`}
      surface="bg-bg"
      onCustom={() => setCustomTypeOpen(true)}
    />
  )

  return (
    <FullScreenLayer label={quote?.title ?? (editing ? 'Edit Custom Item' : 'Add Custom Item')} className="z-50">
      <header className="flex min-h-16 shrink-0 items-center gap-2 bg-border-subtle px-3 py-2 md:min-h-[5.25rem] md:px-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <ArrowLeft size={22} />
        </button>
        {quote ? (
          <div className="min-w-0 flex-1">{quote.heading}</div>
        ) : (
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-text">{editing ? 'Edit Custom Item' : 'Add Custom Item'}</h1>
        )}
        <div className="hidden items-center gap-2 md:flex">
          {priceField(`${id}-price`, 'w-48')}
          {qtyField(`${id}-qty`)}
          {saveButton('h-14 min-w-40')}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {quote?.error && !shown ? (
          <p role="alert" className="mx-4 mt-4 flex items-center justify-center gap-2.5 rounded bg-danger-tint px-4 py-3 text-center text-sm text-text">
            <CircleAlert size={20} className="shrink-0 text-danger" aria-hidden />
            {quote.error}
          </p>
        ) : null}
        {shown ? (
          <p id={`${id}-problem`} role="alert" className="mx-4 mt-4 flex items-center justify-center gap-2.5 rounded bg-danger-tint px-4 py-3 text-center text-sm text-text">
            <CircleAlert size={20} className="shrink-0 text-danger" aria-hidden />
            {shown}
          </p>
        ) : null}

        <div className="grid items-start gap-6 p-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:pb-8 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.6fr)] lg:gap-8">
          {quote ? (
            <div className="overflow-hidden rounded bg-border-subtle p-1.5 shadow-sm lg:max-w-[38rem]">
              {quote.photo ? (
                <img src={quote.photo.url} alt={quote.photo.alt} className="aspect-[4/3] w-full object-cover lg:aspect-square" />
              ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center lg:aspect-square">
                  <ImageIcon className="size-1/3 text-text-faint" strokeWidth={1.25} aria-label="No photo" />
                </div>
              )}
            </div>
          ) : (
            // Photos: the newest one is shown; tapping it opens them all.
            <div className="relative overflow-hidden rounded bg-border-subtle shadow-sm lg:max-w-[38rem]">
              {newest ? (
                <button type="button" onClick={() => setGalleryOpen(true)} aria-label={`View all ${photos.length} photos`} className="relative block w-full">
                  <img src={newest.url} alt={newest.name} className="aspect-[4/3] w-full object-cover lg:aspect-square" />
                  {photos.length > 1 ? (
                    <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-info text-xs font-medium text-white tabular shadow-sm" aria-hidden>
                      {photos.length}
                    </span>
                  ) : null}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setLibraryOpen(true)}
                  aria-label="Add photos"
                  className="flex aspect-[4/3] w-full items-center justify-center transition-colors duration-150 active:bg-border lg:aspect-square lg:hover:bg-border"
                >
                  <ImageIcon className="size-1/2 text-text-faint" strokeWidth={1.25} aria-hidden />
                </button>
              )}
              <button
                type="button"
                onClick={() => setLibraryOpen(true)}
                disabled={photos.length >= MAX_PHOTOS}
                className="flex h-11 w-full items-center justify-center bg-bg text-xs font-medium tracking-widest text-text uppercase transition-colors duration-150 active:bg-border disabled:text-text-faint lg:hover:enabled:bg-border-subtle"
              >
                {photos.length ? `Add photos (${photos.length})` : 'Add photos'}
              </button>
            </div>
          )}

          <div className="min-w-0 space-y-4">
            {/* The heading and hint only show until a type is chosen; the field itself never moves (it keeps focus while typing). */}
            {chosen ? null : (
              <div>
                <h2 id={`${id}-type-heading`} className="text-base font-semibold text-text">
                  Item Type
                </h2>
                <p id={`${id}-type-hint`} className="mt-2 mb-2 text-[15px] leading-6 text-text-muted">
                  Select an item type below to see the relevant variants like size, flavor, etc. Click{' '}
                  <ListPlus size={18} className="inline align-text-bottom" aria-label="the list-plus icon" /> to enter a custom item type.
                </p>
              </div>
            )}
            {typeField}
            {types.isError && !types.data ? (
              <p role="alert" className="text-sm text-danger">
                Couldn&apos;t load item types.{' '}
                <button type="button" onClick={() => types.refetch()} className="underline underline-offset-2">
                  Try again
                </button>{' '}
                or enter your own with the icon.
              </p>
            ) : null}

            {chosen ? (
              <>
                <UnderlineTabs
                  tabs={[
                    { value: 'options', label: 'Options' },
                    { value: 'notes', label: 'Notes' },
                  ]}
                  value={tab}
                  onChange={setTab}
                  label="Custom item details"
                />

                {tab === 'options' ? (
                  <div role="tabpanel" aria-label="Options" className="space-y-4">
                    {typeVariants.length > 0 ? (
                      <Card>
                        <div className="space-y-6">
                          {typeVariants.map((v) =>
                            v.multiple ? (
                              <CheckList
                                key={`${typeName}:${v.name}`}
                                id={`${id}-variant-${v.name}`}
                                label={v.name}
                                options={v.values}
                                value={variants[v.name] ?? ''}
                                onChange={(value) => setVariants((all) => ({ ...all, [v.name]: value }))}
                              />
                            ) : (
                              <PickOrType
                                key={`${typeName}:${v.name}`}
                                id={`${id}-variant-${v.name}`}
                                label={v.name}
                                options={v.values}
                                prices={v.prices}
                                groups={v.groups}
                                details={v.details}
                                onCustom={() => setCustomFor(v.name)}
                                customAmount={customAmounts[v.name]}
                                value={variants[v.name] ?? ''}
                                onChange={(value) => setVariants((all) => ({ ...all, [v.name]: value }))}
                                error={touched && !variants[v.name]?.trim() ? chooseA(v.name) : null}
                              />
                            ),
                          )}
                        </div>
                      </Card>
                    ) : null}
                    <Card title={<><Settings size={20} strokeWidth={1.5} className="text-text-muted" aria-hidden /> Settings</>}>
                      <p className="text-sm text-text-muted">Override whether this custom item is taxable on the current cart.</p>
                      <label className="mt-4 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-[15px] text-text">
                        <input type="checkbox" role="switch" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} className="peer sr-only" />
                        <span
                          className="relative h-3.5 w-9 shrink-0 rounded-full bg-text-faint transition-colors duration-150 peer-checked:bg-accent-muted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent after:absolute after:top-1/2 after:left-0 after:size-5 after:-translate-y-1/2 after:rounded-full after:bg-surface after:shadow-[0_1px_3px_rgb(0_0_0/0.35)] after:transition-transform after:duration-150 peer-checked:after:translate-x-4 peer-checked:after:bg-accent"
                          aria-hidden
                        />
                        Apply sales tax to this item
                      </label>
                    </Card>
                    <button
                      type="button"
                      onClick={() => setTab('notes')}
                      disabled={!variantsDone}
                      className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none lg:hover:enabled:bg-accent-hover"
                    >
                      Continue
                    </button>
                  </div>
                ) : (
                  <div role="tabpanel" aria-label="Notes" className="space-y-4">
                    <Card>
                      <div className="space-y-6">
                        <div className="relative">
                          <input
                            id={`${id}-inscription`}
                            value={inscription}
                            onChange={(e) => setInscription(e.target.value)}
                            maxLength={MAX_INSCRIPTION}
                            placeholder=" "
                            autoComplete="off"
                            className="peer h-14 w-full rounded border border-border bg-surface px-3.5 text-base text-text outline-none transition-colors duration-150 focus:border-accent lg:hover:border-text-faint"
                          />
                          <label
                            htmlFor={`${id}-inscription`}
                            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 bg-surface px-1 text-base text-text-muted transition-all duration-150 peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-4 peer-[:not(:placeholder-shown)]:-top-2 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:leading-4"
                          >
                            Inscription
                          </label>
                        </div>
                        <MultiSelect label="Tags" options={tagOptions.data?.tags ?? []} value={tags} onChange={setTags} max={MAX_TAGS} loading={tagOptions.isPending} />
                        <div>
                          <label htmlFor={`${id}-note`} className="sr-only">
                            Notes
                          </label>
                          <textarea
                            id={`${id}-note`}
                            rows={4}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            maxLength={MAX_NOTE}
                            placeholder="Enter text here.."
                            aria-describedby={`${id}-note-hint`}
                            className="block w-full resize-y rounded border border-border bg-surface px-3.5 py-3.5 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent lg:hover:border-text-faint"
                          />
                          <p id={`${id}-note-hint`} className="mt-1 flex justify-between gap-4 text-sm text-text-muted">
                            <span>
                              {moreHelp ? NOTE_HELP : `${NOTE_HELP.slice(0, 110).trimEnd()}…`}{' '}
                              <button type="button" onClick={() => setMoreHelp((v) => !v)} aria-expanded={moreHelp} className="rounded text-text underline underline-offset-2 lg:hover:text-accent">
                                {moreHelp ? 'Show Less' : 'Show More'}
                              </button>
                            </span>
                            {note.length > MAX_NOTE - 100 ? (
                              <span className="tabular">
                                {note.length}/{MAX_NOTE}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </div>
                    </Card>
                    <button
                      type="button"
                      onClick={save}
                      className="hidden h-11 w-full items-center justify-center rounded border border-accent/50 bg-surface text-sm font-medium tracking-wide text-accent uppercase transition-colors duration-150 active:bg-accent-tint md:flex lg:hover:bg-accent-tint"
                    >
                      {removing ? 'Remove' : 'Save'}
                    </button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Phones: price, quantity and save stay in reach at the bottom. */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-2 border-t border-border-subtle bg-surface px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden">
        {priceField(`${id}-price-m`, 'min-w-0 flex-1')}
        {qtyField(`${id}-qty-m`)}
        {saveButton('h-14 px-4')}
      </div>

      <CustomOptionDialog
        label={customFor ?? ''}
        open={customFor !== null}
        onOpenChange={(o) => !o && setCustomFor(null)}
        onAdd={(name, amount) => {
          if (!customFor) return
          setVariants((all) => ({ ...all, [customFor]: name }))
          setCustomAmounts((all) => ({ ...all, [customFor]: amount }))
          setCustomFor(null)
        }}
      />

      <CustomOptionDialog
        label="Item Type"
        withAmount={false}
        open={customTypeOpen}
        onOpenChange={setCustomTypeOpen}
        onAdd={(name) => {
          pickType(name)
          setCustomTypeOpen(false)
        }}
      />

      <PhotoLibraryDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        max={MAX_PHOTOS - photos.length}
        onAttach={(picked) => {
          const added = picked.filter((p) => !photos.some((x) => x.id === p.id)).map((p) => ({ id: p.id, name: p.name, url: p.url, label: PHOTO_LABEL }))
          setPhotos([...photos, ...added].slice(0, MAX_PHOTOS))
          setLibraryOpen(false)
        }}
      />
      <PhotoGallery
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        images={[...photos].reverse().map((p) => ({ id: p.id, url: p.url, name: p.name, removable: true }))}
        onRemove={(photoId) => {
          const next = photos.filter((p) => p.id !== photoId)
          setPhotos(next)
          if (next.length === 0) setGalleryOpen(false)
        }}
        onAddPhotos={photos.length < MAX_PHOTOS ? () => setLibraryOpen(true) : null}
      />
    </FullScreenLayer>
  )
}
