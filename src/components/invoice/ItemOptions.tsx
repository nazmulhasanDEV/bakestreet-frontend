import { useEffect, useId, useState, type ReactNode } from 'react'
import { ArrowLeft, Check, ChevronDown, CircleCheck, Image as ImageIcon, Plus, Settings, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { VariantBadge } from '@/components/dev/VariantBadge'
import { FullScreenLayer } from '@/components/ui/FullScreenLayer'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { parseFee } from '@/components/quick-charge/types'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { useCatalogItem } from '@/components/invoice/useCatalog'
import { ApiError } from '@/services/http'
import { PhotoGallery } from '@/components/invoice/PhotoGallery'
import { PhotoLibraryDialog } from '@/components/invoice/PhotoLibraryDialog'
import { choicePrice, layerParts, offeredChoices } from '@/lib/optionPricing'
import type { CatalogChoice, CatalogItem, CatalogOptionGroup, NoteFieldSettings, PhotoField } from '@/types/catalog'
import { EMPTY_NOTES, type InvoiceLine, type LineNotes, type LineOption, type LinePhoto } from '@/components/invoice/draft'

const MAX_QTY = 999
const MAX_CUSTOM_PRICE = 1_000_000 // cents

/** A white card whose title row collapses it. */
function Panel({ title, icon, defaultOpen = true, children }: { title: ReactNode; icon?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <section aria-labelledby={id} className="rounded bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-16 w-full items-center justify-between gap-3 rounded px-4 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
      >
        <h2 id={id} className="flex min-w-0 items-center gap-2 text-base font-semibold text-text">
          {icon}
          {title}
        </h2>
        <ChevronDown size={20} className={cn('text-text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? <div className="px-4 pb-6">{children}</div> : null}
    </section>
  )
}

const choiceTile =
  'relative flex min-h-[5.5rem] cursor-pointer flex-col items-center justify-center rounded bg-border-subtle px-2 py-3 text-center transition-colors duration-150 has-[:checked]:bg-accent-tint has-[:checked]:ring-2 has-[:checked]:ring-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent active:bg-border lg:hover:bg-border lg:has-[:checked]:hover:bg-accent-tint'

const CUSTOM = 'custom'

interface ItemOptionsProps {
  itemId: string
  /** Editing a line already on the invoice. */
  line?: InvoiceLine
  onClose: () => void
  onSave: (line: Omit<InvoiceLine, 'id'>) => void
  /** Editing only: quantity 0 removes the line. */
  onRemove?: () => void
}

/** The item screen: pick its options (Size, Flavor…), quantity and tax, then add it to the invoice. Full-screen. */
export function ItemOptions({ itemId, line, onClose, onSave, onRemove }: ItemOptionsProps) {
  const query = useCatalogItem(itemId)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const title = query.data?.item.name ?? line?.name

  return (
    <FullScreenLayer label={title ?? 'Item'} className="z-50">
      {query.data ? (
        <OptionsForm key={query.data.item.id} item={query.data.item} line={line} onClose={onClose} onSave={onSave} onRemove={onRemove} />
      ) : (
        <>
          <Header title={title} onClose={onClose} />
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {query.isError ? (
              <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
                <p className="text-sm font-medium text-text">
                  {query.error instanceof ApiError && query.error.status === 404 ? query.error.message : "Couldn't load this item"}
                </p>
                <p className="mt-1 text-sm text-text-muted">
                  {query.error instanceof ApiError && query.error.status === 404 ? 'Go back and pick another item.' : 'Check your connection and try again.'}
                </p>
                <Button variant="secondary" className="mt-4" onClick={() => (query.error instanceof ApiError && query.error.status === 404 ? onClose() : query.refetch())}>
                  {query.error instanceof ApiError && query.error.status === 404 ? 'Go back' : 'Try again'}
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.6fr)]" aria-busy="true" aria-label="Loading item">
                <Skeleton className="aspect-[4/3] rounded lg:aspect-square" />
                <div className="space-y-4">
                  <Skeleton className="h-72 rounded" />
                  <Skeleton className="h-36 rounded" />
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </FullScreenLayer>
  )
}

function Header({ title, badge, onClose, children }: { title?: string; badge?: ReactNode; onClose: () => void; children?: ReactNode }) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border-subtle px-3 md:h-[5.25rem] md:px-5">
      <button
        type="button"
        onClick={onClose}
        aria-label="Back"
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
      >
        <ArrowLeft size={22} />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <h1 className="min-w-0 truncate text-base font-semibold text-text">{title ?? <Skeleton className="h-5 w-32 rounded" />}</h1>
        {badge}
      </div>
      {children}
    </header>
  )
}

interface Selection {
  /** A choice id, CUSTOM, or null while nothing is picked. */
  choiceId: string | null
  customName: string
  /** Dollars as typed. */
  customPrice: string
}

/** One thing to pick: a group, or one layer of it (a double cake takes two flavors, each its own section). */
interface Slot {
  /** The group's id, or "id:1" for its second layer… */
  key: string
  group: CatalogOptionGroup
  /** "Flavor", "Layer-1 Flavor", "Filling 2" */
  label: string
  part: { part?: string }
}

const slot = (group: CatalogOptionGroup, n = 0, part = ''): Slot => ({
  key: n ? `${group.id}:${n}` : group.id,
  group,
  label: !part ? group.name : group.layered === 'filling' ? part : `${part} ${group.name}`,
  part: part ? { part } : {},
})

/** What the item asks with the chosen size: groups it doesn't offer are left out, flavors come once per layer. */
const slotsFor = (item: CatalogItem, size: CatalogChoice | null) =>
  item.optionGroups
    .filter((g) => g.choices.length === 0 || offeredChoices(g, size).length > 0)
    .flatMap((g) => layerParts(g, size).map((part, n) => slot(g, n, part)))

const NOTHING: Selection = { choiceId: null, customName: '', customPrice: '' }

/** Turns one group's selection into a line option, or the reasons it can't be one yet. */
/** `size`, `basePrice`: the chosen size and its price, for what add-ons cost with it. */
function resolve({ group, part }: Slot, sel: Selection, size: CatalogChoice | null = null, basePrice = 0): { option: LineOption | null; errors: { name: string | null; price: string | null } } {
  if (sel.choiceId !== CUSTOM) {
    const c = group.choices.find((ch) => ch.id === sel.choiceId)
    const price = c ? choicePrice(c, size, basePrice) : null
    return { option: c && price !== null ? { groupId: group.id, groupName: group.name, ...part, choiceId: c.id, name: c.name, price } : null, errors: { name: null, price: null } }
  }
  const errors = customErrors(sel.customName, sel.customPrice)
  const price = sel.customPrice.trim() ? parseFee(sel.customPrice)! : 0
  return { option: errors.name || errors.price ? null : { groupId: group.id, groupName: group.name, ...part, choiceId: null, name: sel.customName.trim(), price }, errors }
}

/** A custom choice: a name, and an optional surcharge (blank = no extra charge). */
function customErrors(name: string, price: string): { name: string | null; price: string | null } {
  const n = name.trim()
  const cents = price.trim() ? parseFee(price) : 0
  return {
    name: !n ? 'Enter a name.' : n.length > 40 ? 'Keep the name under 40 characters.' : null,
    price: cents === null ? 'Enter an amount, e.g. 12.50.' : cents > MAX_CUSTOM_PRICE ? `Enter an amount up to ${formatMoney(MAX_CUSTOM_PRICE)}.` : null,
  }
}

/** "Dietary-options-" → "Dietary options", for "Enter …" and "Add Custom …". */
const plainName = (name: string) => name.replace(/-/g, ' ').replace(/\s+/g, ' ').trim()

function initialSelection(group: CatalogOptionGroup, saved?: LineOption): Selection {
  if (saved && saved.choiceId === null) return { choiceId: CUSTOM, customName: saved.name, customPrice: saved.price ? (saved.price / 100).toFixed(2) : '' }
  if (saved && group.choices.some((c) => c.id === saved.choiceId)) return { choiceId: saved.choiceId, customName: '', customPrice: '' }
  // The catalog's usual choice, or the only one there is.
  // (Never for an optional group: skipping it must stay the default.)
  const only = group.choices.length === 1 && !group.allowCustom && group.required !== false ? group.choices[0]!.id : null
  return { choiceId: group.defaultChoiceId ?? only, customName: '', customPrice: '' }
}

/** Every group's picks: what the line has (one or more per group), else the usual choice. */
function initialSelections(item: CatalogItem, line?: InvoiceLine): Record<string, Selection> {
  return Object.fromEntries(
    item.optionGroups.flatMap((g) => {
      const saved = line?.options.filter((o) => o.groupId === g.id) ?? []
      return saved.length ? saved.map((o, n) => [slot(g, n).key, initialSelection(g, o)]) : [[g.id, initialSelection(g)]]
    }),
  )
}

/** Once a section is done its header reads "✓ FILLING | Chocolate Buttercream". */
function DoneHeading({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2 font-normal">
      <CircleCheck size={20} className="shrink-0 fill-success text-surface" aria-hidden />
      <span className="text-[11px] tracking-widest text-text-muted uppercase">{label}</span>
      <span className="h-4 w-px bg-border" aria-hidden />
      <span className="truncate text-[15px] text-text">{value}</span>
    </span>
  )
}

const photoTile = 'relative flex size-32 shrink-0 flex-col items-center justify-center overflow-hidden rounded'

/** "Add Photo" opens the photo library; attached photos show here with a remove button. */
function PhotoPanel({
  field,
  photos,
  onChange,
  onAdd,
  touched,
}: {
  field: PhotoField
  photos: LinePhoto[]
  onChange: (photos: LinePhoto[]) => void
  onAdd: () => void
  touched: boolean
}) {
  const hintId = useId()
  const missing = touched && field.required && photos.length === 0
  const value = `${photos.length} ${photos.length === 1 ? 'Photo' : 'Photos'}`

  return (
    <Panel title={photos.length > 0 ? <DoneHeading label="Photo" value={value} /> : field.label}>
      <div className="flex flex-wrap gap-4">
        {photos.map((ph) => (
          <div key={ph.id} className={cn(photoTile, 'bg-border-subtle')}>
            <img src={ph.url} alt={ph.name} className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(photos.filter((x) => x.id !== ph.id))}
              aria-label={`Remove ${ph.name}`}
              className="group/remove absolute top-0 right-0 flex size-11 items-center justify-center rounded-full lg:size-8"
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-text-muted text-white ring-2 ring-surface transition-colors duration-150 group-active/remove:bg-text lg:group-hover/remove:bg-text">
                <X size={12} strokeWidth={3} />
              </span>
            </button>
          </div>
        ))}
        {photos.length < field.maxPhotos ? (
          <button
            type="button"
            onClick={onAdd}
            aria-describedby={hintId}
            className={cn(
              photoTile,
              'border border-dashed bg-border-subtle text-sm text-text transition-colors duration-150 active:bg-border lg:hover:bg-border',
              missing ? 'border-danger' : 'border-text-faint',
            )}
          >
            <Plus size={22} strokeWidth={1.5} className="text-text-muted" aria-hidden />
            <span className="mt-1">Add Photo</span>
          </button>
        ) : null}
      </div>
      <p id={hintId} className="mt-4 text-xs leading-5 text-text-muted">
        {field.hint}
      </p>
      {missing ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          Add a photo for the {field.label.toLowerCase()}.
        </p>
      ) : null}
    </Panel>
  )
}

/** "Add Custom Size": a name plus an optional surcharge. Also edits a custom choice already added. */
function CustomOptionDialog({
  group,
  open,
  onOpenChange,
  initial,
  onAdd,
}: {
  group: CatalogOptionGroup
  open: boolean
  onOpenChange: (open: boolean) => void
  initial: { name: string; price: string }
  onAdd: (name: string, price: string) => void
}) {
  const id = useId()
  const [name, setName] = useState(initial.name)
  const [surcharge, setSurcharge] = useState(Boolean(initial.price))
  const [amount, setAmount] = useState(initial.price)
  const [touched, setTouched] = useState(false)
  const errors = customErrors(name, surcharge ? amount : '')
  const amountMissing = surcharge && !amount.trim()
  const ready = !errors.name && !errors.price && !amountMissing
  const nameError = touched || name ? errors.name : null
  const priceError = surcharge && (touched || amount) ? (amountMissing ? 'Enter the surcharge amount.' : errors.price) : null

  function add() {
    setTouched(true)
    if (!ready) return
    onAdd(name.trim(), surcharge ? amount.trim() : '')
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Add Custom ${plainName(group.name)}`}
      footer={
        <button
          type="button"
          onClick={add}
          disabled={!ready}
          className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none lg:h-10 lg:hover:enabled:bg-accent-hover"
        >
          {initial.name ? 'Update option' : 'Add option'}
        </button>
      }
    >
      <form
        className="space-y-6 px-6 py-6"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <p className="text-[15px] leading-6 text-text-muted">
          Custom option allows you to enter a value that&apos;s not included in your standard list of options. If you plan to use a custom item type often,
          use Online Chat to request it to be added to your catalog.
        </p>
        <Field id={`${id}-name`} label="Name" required error={nameError}>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            autoFocus
            autoComplete="off"
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? `${id}-name-error` : undefined}
            className={fieldClass}
          />
        </Field>
        <div className="grid min-h-14 items-center gap-4 sm:grid-cols-2">
          <Switch checked={surcharge} onChange={setSurcharge} label="Add Surcharge" />
          {surcharge ? (
            <Field id={`${id}-amount`} label="Amount" error={priceError}>
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-text-muted" aria-hidden>
                $
              </span>
              <input
                id={`${id}-amount`}
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoFocus
                aria-invalid={Boolean(priceError)}
                aria-describedby={priceError ? `${id}-amount-error` : undefined}
                className={cn(fieldClass, 'pl-7')}
              />
            </Field>
          ) : null}
        </div>
        {/* Enter in either field adds the option. */}
        <button type="submit" hidden tabIndex={-1} aria-hidden />
      </form>
    </ResponsiveDialog>
  )
}

/** The on/off switch used for "Add Surcharge" and "Apply sales tax to this item". */
function Switch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-[15px] text-text">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        className="relative h-3.5 w-9 shrink-0 rounded-full bg-text-faint transition-colors duration-150 peer-checked:bg-accent-muted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent after:absolute after:top-1/2 after:left-0 after:size-5 after:-translate-y-1/2 after:rounded-full after:bg-surface after:shadow-[0_1px_3px_rgb(0_0_0/0.35)] after:transition-transform after:duration-150 peer-checked:after:translate-x-4 peer-checked:after:bg-accent"
        aria-hidden
      />
      {label}
    </label>
  )
}

/** A choice's price with the chosen size: "$3.00", "+7%", or nothing when it's free. */
function ChoicePrice({ choice, size, always }: { choice: CatalogChoice; size: CatalogChoice | null; always: boolean }) {
  const fixed = size ? choice.bySize?.[size.id]?.price : undefined
  const text = fixed === undefined && choice.percent ? `+${choice.percent}%` : always || (fixed ?? choice.price) > 0 ? formatMoney(fixed ?? choice.price) : null
  return text ? <span className="text-sm text-text-muted tabular">{text}</span> : null
}

function GroupPanel({ slot, size, sel, onChange, touched }: { slot: Slot; size: CatalogChoice | null; sel: Selection; onChange: (sel: Selection) => void; touched: boolean }) {
  const { group, label } = slot
  const id = useId()
  const [dialogOpen, setDialogOpen] = useState(false)
  const { option } = resolve(slot, sel, size)
  // Once a custom value is added it takes the CUSTOM tile's place, and stays even when another choice is picked.
  const added = sel.customName.trim()
  const addedPrice = sel.customPrice.trim() ? (parseFee(sel.customPrice) ?? 0) : 0

  return (
    <Panel title={option ? <DoneHeading label={label} value={option.name} /> : `Select ${label}${group.required === false ? ' (optional)' : ''}`}>
      {group.description ? <p className="-mt-2 mb-4 text-sm text-text-muted">{group.description}</p> : null}
      <fieldset>
        <legend className="sr-only">{label}</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-6">
          {offeredChoices(group, size).map((c) => (
            <label key={c.id} className={choiceTile}>
              <input type="radio" name={id} value={c.id} checked={sel.choiceId === c.id} onChange={() => onChange({ ...sel, choiceId: c.id })} className="sr-only" />
              <span className="text-[15px] leading-6 text-text uppercase">{c.name}</span>
              {c.description ? <span className="text-xs leading-5 text-text">{c.description}</span> : null}
              {/* Add-ons only show a price when they cost extra. */}
              <ChoicePrice choice={c} size={size} always={group.kind === 'base'} />
            </label>
          ))}
          {group.allowCustom && added ? (
            // Tapping it again once it's picked opens it for editing.
            <label className={choiceTile} onClick={() => sel.choiceId === CUSTOM && setDialogOpen(true)}>
              <input
                type="radio"
                name={id}
                value={CUSTOM}
                checked={sel.choiceId === CUSTOM}
                onChange={() => onChange({ ...sel, choiceId: CUSTOM })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    setDialogOpen(true)
                  }
                }}
                aria-describedby={`${id}-custom-hint`}
                className="sr-only"
              />
              <span className="text-[15px] leading-6 text-text uppercase">{added}</span>
              {addedPrice ? <span className="text-sm text-text-muted tabular">+{formatMoney(addedPrice)}</span> : null}
              <span id={`${id}-custom-hint`} className="sr-only">
                Custom. Press Enter to edit.
              </span>
            </label>
          ) : group.allowCustom ? (
            <button type="button" onClick={() => setDialogOpen(true)} className={choiceTile}>
              <span className="text-[15px] leading-6 text-text uppercase">Custom</span>
              <span className="text-xs text-text">Enter {plainName(group.name)}</span>
            </button>
          ) : null}
        </div>
      </fieldset>

      {group.required === false && option ? (
        <button
          type="button"
          onClick={() => onChange({ ...sel, choiceId: null })}
          className="mt-3 flex min-h-11 items-center rounded px-2 text-sm text-accent underline underline-offset-2 transition-colors duration-150 active:bg-accent-tint lg:min-h-8 lg:hover:bg-accent-tint"
        >
          Clear {plainName(group.name).toLowerCase()} (it&apos;s optional)
        </button>
      ) : null}
      {touched && !option && group.required !== false ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          Select a {plainName(label).toLowerCase()}.
        </p>
      ) : null}

      {group.allowCustom ? (
        <CustomOptionDialog
          // Fresh fields each time it opens.
          key={dialogOpen ? 'open' : 'closed'}
          group={group}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          initial={{ name: sel.customName, price: sel.customPrice }}
          onAdd={(name, price) => {
            onChange({ choiceId: CUSTOM, customName: name, customPrice: price })
            setDialogOpen(false)
          }}
        />
      ) : null}
    </Panel>
  )
}

function OptionsForm({ item, line, onClose, onSave, onRemove }: { item: CatalogItem } & Omit<ItemOptionsProps, 'itemId'>) {
  const editing = Boolean(line)
  const [selections, setSelections] = useState<Record<string, Selection>>(() => initialSelections(item, line))
  const [qtyText, setQtyText] = useState(String(line?.quantity ?? 1))
  const [taxable, setTaxable] = useState(line?.taxable ?? item.taxable)
  const [touched, setTouched] = useState(false)
  const [notes, setNotes] = useState<LineNotes>(line?.notes ?? EMPTY_NOTES)
  const [photos, setPhotos] = useState<LinePhoto[]>(line?.photos ?? [])
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const field = item.photoField
  const canAddPhotos = field !== null && photos.length < field.maxPhotos
  const hasNotes = item.noteFields.length > 0
  const [tab, setTab] = useState<'options' | 'notes'>('options')
  const qtyId = useId()
  const qtyMobileId = useId()

  const qty = /^\d+$/.test(qtyText) ? Number(qtyText) : NaN
  const minQty = editing ? 0 : 1
  const qtyError = Number.isNaN(qty) || qty < minQty || qty > MAX_QTY ? `Enter a quantity from ${minQty} to ${MAX_QTY}.` : null
  const removing = editing && qty === 0

  // The size first (the base group leads), then add-ons that may be a percent of it.
  const baseGroup = item.optionGroups.find((g) => g.kind === 'base')
  const base = baseGroup ? resolve(slot(baseGroup), selections[baseGroup.id]!).option : null
  const size = baseGroup?.choices.find((c) => c.id === base?.choiceId) ?? null
  const slots = slotsFor(item, size)
  const options = slots.map((s) => resolve(s, selections[s.key] ?? NOTHING, size, base?.price).option)
  const photosDone = !item.photoField?.required || photos.length > 0
  // Required Notes-tab fields (set on Add Field) must be filled in too.
  const notesDone = (['specialRequest', 'inscription'] as const).every(
    (f) => !item.noteFields.includes(f) || !item.noteSettings?.[f]?.required || (f === 'specialRequest' ? notes.specialRequest : notes.inscription).trim(),
  )
  // "Have Surcharge For Photo Upload": once, as soon as a photo is attached.
  const photoSurcharge = photos.length > 0 ? (item.photoField?.surcharge ?? 0) : 0
  // Groups added with "Field is Required" off may be left empty (but not one layer of two).
  const skippable = (g: CatalogOptionGroup) => g.required === false && !options.some((o) => o?.groupId === g.id)
  const complete = options.every((o, i) => o || skippable(slots[i]!.group)) && photosDone && notesDone
  const valid = removing || (complete && !qtyError)
  // The total shows as soon as the price-setting choice is made; add-ons join it as they're picked.
  const total = base && !qtyError ? (options.reduce((sum, o) => sum + (o?.price ?? 0), 0) + photoSurcharge) * qty : 0

  function save() {
    setTouched(true)
    if (!complete && hasNotes) setTab('options')
    if (!valid) return
    if (removing) return onRemove?.()
    const trimmed = { specialRequest: notes.specialRequest.trim(), inscription: notes.inscription.trim() }
    onSave({ itemId: item.id, name: item.name, imageUrl: item.imageUrl, quantity: qty, options: options.filter((o): o is LineOption => o !== null), notes: trimmed, photos, ...(photoSurcharge ? { photoSurcharge } : {}), taxable })
  }

  // With a Notes tab, the bottom button walks through it first ("Continue"), then saves (phones too).
  const continuing = hasNotes && tab === 'options' && !removing
  function primary() {
    if (!continuing) return save()
    setTab('notes')
    document.getElementById('item-notes-top')?.scrollIntoView({ block: 'start' })
  }

  const saveLabel = removing ? 'Remove' : formatMoney(total)
  const qtyInput = (id: string, className: string) => (
    <div className={cn('flex flex-col items-center', className)}>
      <label htmlFor={id} className="text-[10px] tracking-widest text-text-muted uppercase">
        Qty
      </label>
      <input
        id={id}
        inputMode="numeric"
        value={qtyText}
        onChange={(e) => setQtyText(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onFocus={(e) => e.target.select()}
        aria-invalid={Boolean(qtyError)}
        aria-describedby={qtyError ? `${id}-error` : undefined}
        className={cn(
          'h-10 w-16 border-b-2 bg-surface text-center text-xl font-medium text-text tabular outline-none transition-colors duration-150 focus:border-accent',
          qtyError ? 'border-danger' : 'border-text-faint',
        )}
      />
      {qtyError ? (
        <span id={`${id}-error`} className="sr-only">
          {qtyError}
        </span>
      ) : null}
    </div>
  )

  return (
    <>
      <Header title={item.name} badge={<VariantBadge item={item} />} onClose={onClose}>
        <div className="hidden items-center gap-4 md:flex">
          <span className="text-xl font-bold text-text tabular" aria-label={`Total ${formatMoney(total)}`}>
            {formatMoney(total)}
          </span>
          {qtyInput(qtyId, '')}
          <button
            type="button"
            onClick={save}
            disabled={!valid}
            aria-label={removing ? `Remove ${item.name}` : `${editing ? 'Update' : 'Add'} ${item.name}, ${formatMoney(total)}`}
            className="flex h-14 min-w-40 items-center justify-center gap-2 rounded bg-accent px-6 text-sm font-medium text-white shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none lg:hover:enabled:bg-accent-hover"
          >
            {saveLabel} {removing ? null : <Check size={18} />}
          </button>
        </div>
      </Header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-1 items-start gap-4 p-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:pb-8 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.6fr)] lg:gap-[clamp(1rem,8vw,10rem)]">
          <Preview item={item} photos={photos} onOpen={() => setGalleryOpen(true)} />

          <div className="space-y-4">
            {hasNotes ? (
              <UnderlineTabs
                tabs={[
                  { value: 'options', label: 'Options' },
                  { value: 'notes', label: 'Notes' },
                ]}
                value={tab}
                onChange={setTab}
                label={`${item.name} details`}
              />
            ) : null}

            {tab === 'notes' ? (
              <NotesPanel item={item} notes={notes} onChange={setNotes} touched={touched} />
            ) : (
              <>
                {slots.map((s) => (
                  <GroupPanel key={s.key} slot={s} size={size} sel={selections[s.key] ?? NOTHING} onChange={(sel) => setSelections((all) => ({ ...all, [s.key]: sel }))} touched={touched} />
                ))}

                {item.photoField ? (
                  <PhotoPanel field={item.photoField} photos={photos} onChange={setPhotos} onAdd={() => setLibraryOpen(true)} touched={touched} />
                ) : null}

                {/* Collapsed on items with a Notes tab (as in the bakery's app), so Continue stays near. */}
                <Panel title="Settings" defaultOpen={item.noteFields.length === 0} icon={<Settings size={20} strokeWidth={1.5} className="text-text-muted" aria-hidden />}>
                  <p className="text-sm text-text-muted">Override product catalog tax setting for this cart line only.</p>
                  <div className="mt-4">
                    <Switch checked={taxable} onChange={setTaxable} label="Apply sales tax to this item" />
                  </div>
                </Panel>
              </>
            )}

            <button
              type="button"
              onClick={primary}
              disabled={continuing ? !complete : !valid}
              className="hidden h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none md:flex lg:hover:enabled:bg-accent-hover"
            >
              {removing ? 'Remove' : continuing ? 'Continue' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {field ? (
        <>
          <PhotoGallery
            open={galleryOpen}
            onOpenChange={setGalleryOpen}
            images={[
              // Attachments first (newest first), then the product photo.
              ...[...photos].reverse().map((p) => ({ id: p.id, url: p.url, name: p.name, removable: true })),
              ...(item.imageUrl ? [{ id: 'product', url: item.imageUrl, name: item.name, removable: false }] : []),
            ]}
            onRemove={(id) => {
              const next = photos.filter((p) => p.id !== id)
              setPhotos(next)
              if (next.length === 0) setGalleryOpen(false)
            }}
            onAddPhotos={canAddPhotos ? () => setLibraryOpen(true) : null}
          />
          <PhotoLibraryDialog
            open={libraryOpen}
            onOpenChange={setLibraryOpen}
            max={field.maxPhotos - photos.length}
            onAttach={(picked) => {
              // Already attached ones aren't added twice.
              const added = picked.filter((p) => !photos.some((x) => x.id === p.id)).map((p) => ({ id: p.id, name: p.name, url: p.url, label: field.label }))
              setPhotos([...photos, ...added].slice(0, field.maxPhotos))
              setLibraryOpen(false)
            }}
          />
        </>
      ) : null}

      {/* Phones: total, quantity and save stay in reach at the bottom. */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-3 border-t border-border-subtle bg-surface px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] md:hidden">
        {qtyInput(qtyMobileId, 'shrink-0')}
        <button
          type="button"
          onClick={primary}
          disabled={continuing ? !complete : !valid}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none"
        >
          {removing ? 'Remove' : continuing ? 'Continue' : <>Save · <span className="tabular">{formatMoney(total)}</span></>}
        </button>
      </div>
    </>
  )
}

/** Built-in Notes-tab fields (items from the bakery's catalog). */
const NOTE_DEFAULTS: Record<'specialRequest' | 'inscription', NoteFieldSettings> = {
  specialRequest: { label: 'Special Request', hint: 'At our discretion, we will try to accommodate your request on a best-effort basis.', maxLength: 500, required: false },
  inscription: { label: 'Inscription', hint: '', maxLength: 60, required: false },
}

/** The Notes tab. Items made with Add Item bring their own label, hint, length limit and required flag. */
function NotesPanel({ item, notes, onChange, touched }: { item: CatalogItem; notes: LineNotes; onChange: (notes: LineNotes) => void; touched: boolean }) {
  const request = { ...NOTE_DEFAULTS.specialRequest, ...item.noteSettings?.specialRequest }
  const inscription = { ...NOTE_DEFAULTS.inscription, ...item.noteSettings?.inscription }
  const missing = (s: NoteFieldSettings, v: string) => touched && s.required && !v.trim()
  return (
    <section id="item-notes-top" role="tabpanel" aria-label="Notes" className="scroll-mt-4 space-y-6 rounded bg-surface px-4 pt-10 pb-10">
      {item.noteFields.includes('specialRequest') ? (
        <div>
          <label htmlFor="note-request" className="sr-only">
            {request.label}
            {request.required ? ' (required)' : ''}
          </label>
          <textarea
            id="note-request"
            rows={3}
            value={notes.specialRequest}
            onChange={(e) => onChange({ ...notes, specialRequest: e.target.value })}
            maxLength={request.maxLength}
            placeholder={`${request.label}${request.required ? ' *' : ''}`}
            aria-describedby="note-request-hint"
            aria-invalid={missing(request, notes.specialRequest)}
            className={cn(
              'block w-full resize-y rounded border bg-surface px-3.5 py-4 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent lg:hover:border-text-faint',
              missing(request, notes.specialRequest) ? 'border-danger' : 'border-border',
            )}
          />
          <p id="note-request-hint" className="mt-1 flex justify-between gap-4 px-3.5 text-xs text-text-muted">
            <span className={cn(missing(request, notes.specialRequest) && 'text-danger')}>{missing(request, notes.specialRequest) ? `${request.label} is required.` : request.hint}</span>
            {notes.specialRequest.length > request.maxLength * 0.8 ? (
              <span className="shrink-0 tabular">
                {notes.specialRequest.length}/{request.maxLength}
              </span>
            ) : null}
          </p>
        </div>
      ) : null}
      {item.noteFields.includes('inscription') ? (
        <div>
          <label htmlFor="note-inscription" className="sr-only">
            {inscription.label}
            {inscription.required ? ' (required)' : ''}
          </label>
          <input
            id="note-inscription"
            value={notes.inscription}
            onChange={(e) => onChange({ ...notes, inscription: e.target.value })}
            maxLength={inscription.maxLength}
            placeholder={`${inscription.label}${inscription.required ? ' *' : ''}`}
            aria-describedby="note-inscription-hint"
            aria-invalid={missing(inscription, notes.inscription)}
            className={cn(fieldClass, 'px-3.5 placeholder:text-text-muted', missing(inscription, notes.inscription) && 'border-danger')}
          />
          <p id="note-inscription-hint" className="mt-1 flex justify-between gap-4 px-3.5 text-xs text-text-muted">
            <span className={cn(missing(inscription, notes.inscription) && 'text-danger')}>{missing(inscription, notes.inscription) ? `${inscription.label} is required.` : inscription.hint}</span>
            <span className={cn('shrink-0 tabular', !notes.inscription && 'sr-only')}>
              {notes.inscription.length}/{inscription.maxLength} characters
            </span>
          </p>
        </div>
      ) : null}
    </section>
  )
}

/**
 * The big picture on the left. Once photos are attached it shows the newest one, with a badge counting every
 * picture (attachments plus the product photo); tapping it opens them all in the gallery.
 */
function Preview({ item, photos, onOpen }: { item: CatalogItem; photos: LinePhoto[]; onOpen: () => void }) {
  const newest = photos[photos.length - 1]
  const shown = newest ? { url: newest.url, name: newest.name } : item.imageUrl ? { url: item.imageUrl, name: item.name } : null
  const count = photos.length + (item.imageUrl ? 1 : 0)
  const frame = 'relative block w-full rounded bg-surface p-1 shadow-sm lg:sticky lg:top-0 lg:max-w-[28rem]'

  if (!shown) {
    return (
      <div className={frame}>
        <span className="flex aspect-[4/3] w-full items-center justify-center bg-border-subtle lg:aspect-square">
          <ImageIcon className="size-1/3 text-text-faint" strokeWidth={1.25} aria-hidden />
        </span>
      </div>
    )
  }

  const picture = <img src={shown.url} alt={shown.name} className="aspect-[4/3] w-full rounded-sm object-cover lg:aspect-square" />
  if (photos.length === 0) return <div className={frame}>{picture}</div>

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`View all ${count} photos`}
      className={cn(frame, 'cursor-pointer transition-opacity duration-150 active:opacity-90 lg:hover:opacity-95')}
    >
      {picture}
      <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-info text-xs font-medium text-white tabular shadow-sm" aria-hidden>
        {count}
      </span>
    </button>
  )
}

const fieldClass =
  'block h-14 w-full rounded border border-border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent aria-invalid:border-danger lg:hover:border-text-faint'

function Field({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error: string | null; children: ReactNode }) {
  return (
    <div>
      <div className="relative">
        <label htmlFor={id} className="absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4 text-text-muted">
          {label} {required ? <span aria-hidden>*</span> : null}
        </label>
        {children}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
