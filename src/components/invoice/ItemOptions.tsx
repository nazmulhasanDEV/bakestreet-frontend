import { useEffect, useId, useState, type ReactNode } from 'react'
import { ArrowLeft, Check, ChevronDown, CircleCheck, Image as ImageIcon, Plus, Settings, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FullScreenLayer } from '@/components/ui/FullScreenLayer'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { parseFee } from '@/components/quick-charge/types'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { useCatalogItem } from '@/components/invoice/useCatalog'
import { ApiError } from '@/services/http'
import { PhotoLibraryDialog } from '@/components/invoice/PhotoLibraryDialog'
import type { CatalogItem, CatalogOptionGroup, PhotoField } from '@/types/catalog'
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
        <h2 id={id} className="flex items-center gap-2 text-base font-semibold text-text">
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

function Header({ title, onClose, children }: { title?: string; onClose: () => void; children?: ReactNode }) {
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
      <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-text">{title ?? <Skeleton className="h-5 w-32 rounded" />}</h1>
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

/** Turns one group's selection into a line option, or the reasons it can't be one yet. */
function resolve(group: CatalogOptionGroup, sel: Selection): { option: LineOption | null; errors: { name: string | null; price: string | null } } {
  const noun = group.name.toLowerCase()
  if (sel.choiceId !== CUSTOM) {
    const c = group.choices.find((ch) => ch.id === sel.choiceId)
    return { option: c ? { groupId: group.id, groupName: group.name, choiceId: c.id, name: c.name, price: c.price } : null, errors: { name: null, price: null } }
  }
  const name = sel.customName.trim()
  // An add-on's price may be left empty (no upcharge); a base price can't.
  const price = group.kind === 'addon' && !sel.customPrice.trim() ? 0 : parseFee(sel.customPrice)
  const errors = {
    name: !name ? `Enter the ${noun}.` : name.length > 40 ? `Keep the ${noun} under 40 characters.` : null,
    price:
      price === null
        ? 'Enter a price, e.g. 12.50.'
        : group.kind === 'base' && price === 0
          ? 'Enter a price above $0.'
          : price > MAX_CUSTOM_PRICE
            ? `Enter a price up to ${formatMoney(MAX_CUSTOM_PRICE)}.`
            : null,
  }
  return { option: errors.name || errors.price ? null : { groupId: group.id, groupName: group.name, choiceId: null, name, price: price! }, errors }
}

function initialSelection(group: CatalogOptionGroup, line?: InvoiceLine): Selection {
  const saved = line?.options.find((o) => o.groupId === group.id)
  if (saved && saved.choiceId === null) return { choiceId: CUSTOM, customName: saved.name, customPrice: (saved.price / 100).toFixed(2) }
  if (saved && group.choices.some((c) => c.id === saved.choiceId)) return { choiceId: saved.choiceId, customName: '', customPrice: '' }
  // The catalog's usual choice, or the only one there is.
  const only = group.choices.length === 1 && !group.allowCustom ? group.choices[0]!.id : null
  return { choiceId: group.defaultChoiceId ?? only, customName: '', customPrice: '' }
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
function PhotoPanel({ field, photos, onChange, touched }: { field: PhotoField; photos: LinePhoto[]; onChange: (photos: LinePhoto[]) => void; touched: boolean }) {
  const [libraryOpen, setLibraryOpen] = useState(false)
  const hintId = useId()
  const missing = touched && field.required && photos.length === 0
  const value = photos.length === 1 ? photos[0]!.name : `${photos.length} photos`

  return (
    <Panel title={photos.length > 0 ? <DoneHeading label={field.label} value={value} /> : field.label}>
      <div className="flex flex-wrap gap-4">
        {photos.map((ph) => (
          <div key={ph.id} className={cn(photoTile, 'bg-border-subtle')}>
            <img src={ph.url} alt={ph.name} className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(photos.filter((x) => x.id !== ph.id))}
              aria-label={`Remove ${ph.name}`}
              className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full text-white lg:size-8"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-black/60 transition-colors duration-150 active:bg-black/80 lg:hover:bg-black/75">
                <X size={16} />
              </span>
            </button>
          </div>
        ))}
        {photos.length < field.maxPhotos ? (
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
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
      <PhotoLibraryDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        max={field.maxPhotos - photos.length}
        onAttach={(picked) => {
          onChange([...photos, ...picked.map((p) => ({ id: p.id, name: p.name, url: p.url, label: field.label }))].slice(0, field.maxPhotos))
          setLibraryOpen(false)
        }}
      />
    </Panel>
  )
}

function GroupPanel({ group, sel, onChange, touched }: { group: CatalogOptionGroup; sel: Selection; onChange: (sel: Selection) => void; touched: boolean }) {
  const id = useId()
  const custom = sel.choiceId === CUSTOM
  const { option, errors } = resolve(group, sel)
  const nameError = touched || sel.customName ? errors.name : null
  const priceError = touched || sel.customPrice ? errors.price : null
  const fieldId = (k: string) => `${id}-${k}`

  return (
    <Panel
      title={
        option ? (
          <DoneHeading label={group.name} value={option.name} />
        ) : (
          `Select ${group.name}`
        )
      }
    >
      <fieldset>
        <legend className="sr-only">{group.name}</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-6">
          {group.choices.map((c) => (
            <label key={c.id} className={choiceTile}>
              <input type="radio" name={id} value={c.id} checked={sel.choiceId === c.id} onChange={() => onChange({ ...sel, choiceId: c.id })} className="sr-only" />
              <span className="text-[15px] leading-6 text-text uppercase">{c.name}</span>
              {c.description ? <span className="text-xs leading-5 text-text">{c.description}</span> : null}
              {/* Add-ons only show a price when they cost extra. */}
              {group.kind === 'base' || c.price > 0 ? <span className="text-sm text-text-muted tabular">{formatMoney(c.price)}</span> : null}
            </label>
          ))}
          {group.allowCustom ? (
            <label className={choiceTile}>
              <input type="radio" name={id} value={CUSTOM} checked={custom} onChange={() => onChange({ ...sel, choiceId: CUSTOM })} className="sr-only" />
              <span className="text-[15px] leading-6 text-text uppercase">Custom</span>
              <span className="text-xs text-text">Enter {group.name}</span>
            </label>
          ) : null}
        </div>
      </fieldset>

      {custom ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field id={fieldId('name')} label={group.name} required error={nameError}>
            <input
              id={fieldId('name')}
              value={sel.customName}
              onChange={(e) => onChange({ ...sel, customName: e.target.value })}
              maxLength={60}
              placeholder={group.kind === 'base' ? 'e.g. 2 dozen, assorted' : 'e.g. Ham & Swiss'}
              autoFocus
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? `${fieldId('name')}-error` : undefined}
              className={fieldClass}
            />
          </Field>
          <Field id={fieldId('price')} label={group.kind === 'base' ? 'Price' : 'Extra charge'} required={group.kind === 'base'} error={priceError}>
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-text-muted" aria-hidden>
              $
            </span>
            <input
              id={fieldId('price')}
              inputMode="decimal"
              value={sel.customPrice}
              onChange={(e) => onChange({ ...sel, customPrice: e.target.value })}
              placeholder="0.00"
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? `${fieldId('price')}-error` : undefined}
              className={cn(fieldClass, 'pl-7')}
            />
          </Field>
        </div>
      ) : null}

      {touched && !sel.choiceId ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          Select a {group.name.toLowerCase()}.
        </p>
      ) : null}
    </Panel>
  )
}

function OptionsForm({ item, line, onClose, onSave, onRemove }: { item: CatalogItem } & Omit<ItemOptionsProps, 'itemId'>) {
  const editing = Boolean(line)
  const [selections, setSelections] = useState<Record<string, Selection>>(() =>
    Object.fromEntries(item.optionGroups.map((g) => [g.id, initialSelection(g, line)])),
  )
  const [qtyText, setQtyText] = useState(String(line?.quantity ?? 1))
  const [taxable, setTaxable] = useState(line?.taxable ?? item.taxable)
  const [touched, setTouched] = useState(false)
  const [notes, setNotes] = useState<LineNotes>(line?.notes ?? EMPTY_NOTES)
  const [photos, setPhotos] = useState<LinePhoto[]>(line?.photos ?? [])
  const hasNotes = item.noteFields.length > 0
  const [tab, setTab] = useState<'options' | 'notes'>('options')
  const qtyId = useId()
  const qtyMobileId = useId()

  const qty = /^\d+$/.test(qtyText) ? Number(qtyText) : NaN
  const minQty = editing ? 0 : 1
  const qtyError = Number.isNaN(qty) || qty < minQty || qty > MAX_QTY ? `Enter a quantity from ${minQty} to ${MAX_QTY}.` : null
  const removing = editing && qty === 0

  const options = item.optionGroups.map((g) => resolve(g, selections[g.id]!).option)
  const photosDone = !item.photoField?.required || photos.length > 0
  const complete = options.every(Boolean) && photosDone
  const valid = removing || (complete && !qtyError)
  // The total shows as soon as the price-setting choice is made; add-ons join it as they're picked.
  const base = options.find((o, i) => o && item.optionGroups[i]!.kind === 'base')
  const total = base && !qtyError ? options.reduce((sum, o) => sum + (o?.price ?? 0), 0) * qty : 0

  function save() {
    setTouched(true)
    if (!complete && hasNotes) setTab('options')
    if (!valid) return
    if (removing) return onRemove?.()
    const trimmed = { specialRequest: notes.specialRequest.trim(), inscription: notes.inscription.trim() }
    onSave({ itemId: item.id, name: item.name, imageUrl: item.imageUrl, quantity: qty, options: options as LineOption[], notes: trimmed, photos, taxable })
  }

  // With a Notes tab, the bottom button walks through it first ("Continue"), then saves.
  const continuing = hasNotes && tab === 'options' && !removing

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
      <Header title={item.name} onClose={onClose}>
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
        <div className="grid items-start gap-4 p-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:pb-8 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.6fr)] lg:gap-[clamp(1rem,8vw,10rem)]">
          <div className="overflow-hidden rounded bg-surface p-1 shadow-sm lg:sticky lg:top-0 lg:max-w-[28rem]">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.name} className="aspect-[4/3] w-full object-cover lg:aspect-square" />
            ) : (
              <span className="flex aspect-[4/3] w-full items-center justify-center bg-border-subtle lg:aspect-square">
                <ImageIcon className="size-1/3 text-text-faint" strokeWidth={1.25} aria-hidden />
              </span>
            )}
          </div>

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
              <NotesPanel fields={item.noteFields} notes={notes} onChange={setNotes} />
            ) : (
              <>
                {item.optionGroups.map((g) => (
                  <GroupPanel key={g.id} group={g} sel={selections[g.id]!} onChange={(sel) => setSelections((all) => ({ ...all, [g.id]: sel }))} touched={touched} />
                ))}

                {item.photoField ? (
                  <PhotoPanel field={item.photoField} photos={photos} onChange={setPhotos} touched={touched} />
                ) : null}

                {/* Collapsed on long option lists so Continue stays near. */}
                <Panel title="Settings" defaultOpen={item.optionGroups.length < 4} icon={<Settings size={20} strokeWidth={1.5} className="text-text-muted" aria-hidden />}>
                  <p className="text-sm text-text-muted">Override product catalog tax setting for this cart line only.</p>
                  <label className="mt-4 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-[15px] text-text">
                    <input type="checkbox" role="switch" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} className="peer sr-only" />
                    <span
                      className="relative h-3.5 w-9 rounded-full bg-text-faint transition-colors duration-150 peer-checked:bg-accent-muted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent after:absolute after:top-1/2 after:left-0 after:size-5 after:-translate-y-1/2 after:rounded-full after:bg-surface after:shadow-[0_1px_3px_rgb(0_0_0/0.35)] after:transition-transform after:duration-150 peer-checked:after:translate-x-4 peer-checked:after:bg-accent"
                      aria-hidden
                    />
                    Apply sales tax to this item
                  </label>
                </Panel>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (!continuing) return save()
                setTab('notes')
                document.getElementById('item-notes-top')?.scrollIntoView({ block: 'start' })
              }}
              disabled={continuing ? !complete : !valid}
              className="hidden h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none md:flex lg:hover:enabled:bg-accent-hover"
            >
              {removing ? 'Remove' : continuing ? 'Continue' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {/* Phones: total, quantity and save stay in reach at the bottom. */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-3 border-t border-border-subtle bg-surface px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] md:hidden">
        {qtyInput(qtyMobileId, 'shrink-0')}
        <button
          type="button"
          onClick={save}
          disabled={!valid}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none"
        >
          {removing ? 'Remove' : <>Save · <span className="tabular">{formatMoney(total)}</span></>}
        </button>
      </div>
    </>
  )
}

const SPECIAL_REQUEST_MAX = 500
const INSCRIPTION_MAX = 60

function NotesPanel({ fields, notes, onChange }: { fields: CatalogItem['noteFields']; notes: LineNotes; onChange: (notes: LineNotes) => void }) {
  return (
    <section id="item-notes-top" role="tabpanel" aria-label="Notes" className="scroll-mt-4 space-y-6 rounded bg-surface px-4 pt-10 pb-10">
      {fields.includes('specialRequest') ? (
        <div>
          <label htmlFor="note-request" className="sr-only">
            Special Request
          </label>
          <textarea
            id="note-request"
            rows={3}
            value={notes.specialRequest}
            onChange={(e) => onChange({ ...notes, specialRequest: e.target.value })}
            maxLength={SPECIAL_REQUEST_MAX}
            placeholder="Special Request"
            aria-describedby="note-request-hint"
            className="block w-full resize-y rounded border border-border bg-surface px-3.5 py-4 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent lg:hover:border-text-faint"
          />
          <p id="note-request-hint" className="mt-1 flex justify-between gap-4 px-3.5 text-xs text-text-muted">
            <span>At our discretion, we will try to accommodate your request on a best-effort basis.</span>
            {notes.specialRequest.length > SPECIAL_REQUEST_MAX - 100 ? (
              <span className="shrink-0 tabular">
                {notes.specialRequest.length}/{SPECIAL_REQUEST_MAX}
              </span>
            ) : null}
          </p>
        </div>
      ) : null}
      {fields.includes('inscription') ? (
        <div>
          <label htmlFor="note-inscription" className="sr-only">
            Inscription
          </label>
          <input
            id="note-inscription"
            value={notes.inscription}
            onChange={(e) => onChange({ ...notes, inscription: e.target.value })}
            maxLength={INSCRIPTION_MAX}
            placeholder="Inscription"
            aria-describedby="note-inscription-hint"
            className={cn(fieldClass, 'px-3.5 placeholder:text-text-muted')}
          />
          <p id="note-inscription-hint" className={cn('mt-1 px-3.5 text-right text-xs text-text-muted tabular', !notes.inscription && 'sr-only')}>
            {notes.inscription.length}/{INSCRIPTION_MAX} characters
          </p>
        </div>
      ) : null}
    </section>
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
