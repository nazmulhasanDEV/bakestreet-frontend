import { usePageTitle } from '@/customer/lib/usePageTitle'
import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Image as ImageIcon, Info, Loader2, Minus, Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LayerDialog } from '@/customer/components/item/LayerDialog'
import { OutlinedLink, OutlinedSelect, type SelectOption } from '@/customer/components/item/OutlinedSelect'
import { OutlinedText } from '@/customer/components/item/OutlinedText'
import { PhotoField } from '@/customer/components/item/PhotoField'
import { Slider } from '@/customer/components/ui/Slider'
import { cn } from '@/lib/cn'
import { allowed, layering, optionAmount, priceLine, priceSuffix, sizeField, sizeOption, visibleFields } from '@/customer/lib/item'
import { formatPrice, shortDate } from '@/customer/lib/shop'
import { ApiError } from '@/services/http'
import { storefrontService } from '@/customer/services/storefrontService'
import type { ItemDetail, ItemField } from '@/customer/types/storefront'
import { bakeryDay } from '@/lib/time'

/** /shop/{category}/{name}-{id}: the id is the part after the last "-". */
const idFromSlug = (slug: string) => slug.slice(slug.lastIndexOf('-') + 1)

export function ItemPage() {
  const { item: slug = '' } = useParams()
  const id = idFromSlug(slug)
  const item = useQuery({ queryKey: ['storefront', 'item', id], queryFn: () => storefrontService.item(id), staleTime: 5 * 60_000 })

  usePageTitle(item.data?.name)
  if (item.isPending) return <ItemSkeleton />
  if (item.isError) {
    const gone = item.error instanceof ApiError && item.error.status === 404
    return (
      <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg text-ink">{gone ? 'This item is no longer available.' : "We couldn't load this item."}</p>
        {!gone ? <p className="text-muted">{item.error.message}</p> : null}
        <div className="flex gap-3">
          {!gone ? (
            <button type="button" onClick={() => item.refetch()} className="h-10 rounded bg-brand px-5 text-sm font-medium tracking-wider text-white uppercase shadow-raised hover:bg-brand-hover">
              Try again
            </button>
          ) : null}
          <Link to="/shop" className="flex h-10 items-center rounded bg-quote px-5 text-sm font-medium tracking-wider text-white uppercase shadow-raised hover:bg-quote-hover">
            Online Shop
          </Link>
        </div>
      </div>
    )
  }
  // Keyed so another item starts with a fresh form.
  return <ItemView key={item.data.id} item={item.data} />
}

function ItemView({ item }: { item: ItemDetail }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const sizes = sizeField(item)
  const onlySize = sizes?.options?.length === 1 ? sizes.options[0]!.name : null
  const [selections, setSelections] = useState<Record<string, string[]>>(() => {
    const start: Record<string, string[]> = {}
    if (onlySize) start.size = [onlySize]
    return start
  })
  const [layered, setLayered] = useState<{ flavors: string[]; fillings: string[] }>({ flavors: [], fillings: [] })
  const [layerOpen, setLayerOpen] = useState(false)
  const [photos, setPhotos] = useState<string[]>([])
  const [quantity, setQuantity] = useState(1)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const clearError = (...keys: string[]) =>
    setErrors((all) => {
      const next = { ...all }
      for (const k of keys) delete next[k]
      return next
    })
  const refs = useRef<Record<string, HTMLElement | null>>({})

  const size = sizeOption(item, selections)
  const layers = layering(item, size)
  const fields = visibleFields(item, size)
  const priced = priceLine(item, { selections, layered: layers ? layered : null, photos })
  const total = size ? priced.unitPrice * quantity : 0

  const add = useMutation({
    mutationFn: () => storefrontService.addToCart({ itemId: item.id, selections, layered: layers ? layered : null, photos, quantity }),
    onSuccess: (cart) => {
      queryClient.setQueryData(['storefront', 'cart'], cart)
      navigate('/shop')
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fieldErrors) showProblems(error.fieldErrors)
    },
  })

  function showProblems(problems: Record<string, string>) {
    setErrors(problems)
    const first = fields.find((f) => problems[f.key])
    if (first) {
      const el = refs.current[first.key]
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      el?.focus({ preventScroll: true })
    }
  }

  function pickSize(name: string) {
    const next = sizes?.options?.find((o) => o.name === name) ?? null
    const before = layering(item, size)
    const after = layering(item, next)
    // Choices not offered with the new size are cleared; so are layer picks when the way flavors are chosen changes.
    setSelections((all) => {
      const kept: Record<string, string[]> = { size: [name] }
      for (const f of item.fields) {
        if (f.key === 'size' || !all[f.key]) continue
        kept[f.key] = f.type === 'select' ? all[f.key]!.filter((v) => f.options?.some((o) => o.name === v && allowed(o, next))) : all[f.key]!
      }
      return kept
    })
    if (before?.mode !== after?.mode || before?.flavors !== after?.flavors) setLayered({ flavors: [], fillings: [] })
    else setLayered((l) => ({ flavors: l.flavors.filter((v) => isAllowed('flavor', v, next)), fillings: l.fillings.filter((v) => isAllowed('filling', v, next)) }))
    setErrors({})
  }
  const isAllowed = (key: string, v: string, s: typeof size) => item.fields.find((f) => f.key === key)?.options?.some((o) => o.name === v && allowed(o, s)) ?? false

  const optionsFor = (field: ItemField): SelectOption[] =>
    (field.options ?? [])
      .filter((o) => field.key === 'size' || allowed(o, size))
      .map((o) => ({ value: o.name, label: `${o.name}${priceSuffix(field.key === 'size' ? optionAmount(o, null) : optionAmount(o, size))}`, description: o.description || undefined }))

  function submit() {
    if (Object.keys(priced.problems).length) return showProblems(priced.problems)
    setErrors({})
    add.mutate()
  }

  const [today] = useState(() => bakeryDay())
  const notices = availabilityNotices(item, today)
  const layerChoice = priced.choices.find((c) => c.field === 'flavor')
  const fillingChoice = priced.choices.find((c) => c.field === 'filling')
  const serverError = add.error instanceof ApiError && !add.error.fieldErrors ? add.error.message : add.isError && !(add.error instanceof ApiError) ? "Couldn't add it to your cart. Please try again." : null

  return (
    // The whole page is the form, as on the site, so the ADD TO CART bar can stay stuck to the bottom of the screen.
    <form
      noValidate
      className="mx-auto block max-w-[1200px] px-4 pb-40 sm:px-6"
      onSubmit={(e) => {
        e.preventDefault()
        // A form inside a dialog (flavors by layer) bubbles here through React: only this form's own submit counts.
        if (e.target === e.currentTarget) submit()
      }}
    >
      <div className="flex items-center gap-2.5 pt-4">
        <button type="button" aria-label="go back to previous page" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/shop'))} className="flex items-center gap-1 text-[0.85rem] leading-[1.5] font-semibold tracking-[0.15008px] text-[#555] hover:text-ink">
          <ChevronLeft size={16} aria-hidden /> BACK
        </button>
        <span className="text-xs leading-[1.5] text-[#888]" aria-hidden>
          |
        </span>
        <nav aria-label="breadcrumb">
          <ol className="flex flex-wrap items-center text-[0.95rem] leading-[1.5] tracking-[0.142576px] text-[#555]">
            <li>
              <Link to="/shop" className="underline hover:text-ink">
                Online Shop
              </Link>
            </li>
            {item.category ? (
              <>
                <li className="mx-2 flex" aria-hidden>
                  ›
                </li>
                <li>
                  <Link to={`/shop#${item.category.slug}`} className="underline hover:text-ink">
                    {item.category.name}
                  </Link>
                </li>
              </>
            ) : null}
          </ol>
        </nav>
      </div>

      <div className="mt-8 grid items-start gap-8 md:grid-cols-[minmax(0,658fr)_minmax(0,461fr)]">
        <Gallery item={item} />

        <div>
          <div className="mb-2">
            <h1 className="mb-[0.35em] text-[2rem] leading-[1.167] font-bold tracking-[-0.01562em] text-ink">{item.name}</h1>
          </div>
          {onlySize ? (
            <p className="mt-2 text-sm text-muted">
              Size <span className="mt-0.5 block text-base text-ink">{onlySize}</span>
            </p>
          ) : null}
          <div>
            <span className="inline-flex h-6 max-w-full items-center rounded-full bg-black/8 text-[0.8125rem] leading-[1.5] whitespace-nowrap text-ink">
              <span className="overflow-hidden px-2 text-ellipsis">Pre-order (min {item.leadTimeHours} hour notice)</span>
            </span>
          </div>
          <p className="my-2 text-base text-ink">{item.priceMin === item.priceMax ? formatPrice(item.priceMin) : `${formatPrice(item.priceMin)} - ${formatPrice(item.priceMax)}`}</p>
          {notices.length ? (
            <div className="my-2 flex rounded bg-info-tint px-4 py-1.5 text-sm leading-[1.43] text-[#01579b]" role="alert">
              <span className="mr-3 flex py-[7px] opacity-90">
                <Info size={22} className="shrink-0 text-info-icon" aria-hidden />
              </span>
              <div className="space-y-1 py-2">
                {notices.map((n) => (
                  <p key={n}>{n}</p>
                ))}
              </div>
            </div>
          ) : null}
          <Description paragraphs={item.description} />

          <>
            {fields.some((f) => !(f.key === 'size' && onlySize)) ? (
              <div className="my-6 space-y-6 rounded bg-surface px-4 pt-6 pb-6 [&>*:not([data-photo]):not([data-has-help])]:pb-[3px]">
                {fields.map((f) => {
                  if (f.key === 'size' && onlySize) return null
                  const error = errors[f.key] ?? null
                  const setRef = (el: HTMLElement | null) => (refs.current[f.key] = el)
                  if (layers && (f.key === 'flavor' || (f.key === 'filling' && layers.fillings > 0))) {
                    const choice = f.key === 'flavor' ? layerChoice : fillingChoice
                    const lines = choice ? [`${choice.values.join(' • ')}${priceSuffix(choice.amount)}`] : []
                    return <OutlinedLink key={f.key} label={f.name} required={f.required} lines={lines} onOpen={() => setLayerOpen(true)} error={error} fieldRef={setRef} />
                  }
                  if (f.type === 'select') {
                    return (
                      <OutlinedSelect
                        key={f.key}
                        label={f.name}
                        required={f.required}
                        options={optionsFor(f)}
                        value={selections[f.key] ?? []}
                        max={Math.max(1, f.max)}
                        onChange={(v) => {
                          if (f.key === 'size') return pickSize(v[0]!)
                          setSelections((all) => ({ ...all, [f.key]: v }))
                          clearError(f.key)
                        }}
                        error={error}
                        fieldRef={setRef}
                      />
                    )
                  }
                  if (f.type === 'text') {
                    const multiline = f.key === 'notes' || f.max > 100
                    return (
                      <OutlinedText
                        key={f.key}
                        label={f.name}
                        required={f.required}
                        maxLength={f.max}
                        multiline={multiline}
                        helper={f.description || undefined}
                        value={selections[f.key]?.[0] ?? ''}
                        onChange={(v) => {
                          setSelections((all) => ({ ...all, [f.key]: [v] }))
                          clearError(f.key)
                        }}
                        error={error}
                        fieldRef={setRef}
                      />
                    )
                  }
                  return (
                    <PhotoField
                      key={f.key}
                      name={f.name}
                      required={f.required}
                      max={Math.max(1, f.max)}
                      value={photos}
                      onChange={(v) => {
                        setPhotos(v)
                        clearError(f.key)
                      }}
                      error={error}
                    />
                  )
                })}
              </div>
            ) : null}

            <div className="sticky bottom-0 z-10 my-6 rounded-[5px] bg-band px-4 pt-6 pb-4">
              {serverError ? (
                <p role="alert" className="mb-3 text-sm text-danger">
                  {serverError}
                </p>
              ) : null}
              <div className="flex gap-2.5">
                <QuantityField value={quantity} onChange={setQuantity} />
                <button
                  type="submit"
                  disabled={add.isPending}
                  className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded bg-brand px-[22px] py-2 text-[0.9375rem] leading-[1.75] font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover disabled:opacity-80"
                >
                  {add.isPending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
                  <span className="truncate">{total ? `${formatPrice(total)} | Add to Cart` : 'Add to Cart'}</span>
                </button>
              </div>
            </div>
          </>
        </div>
      </div>

      {layers ? (
        <LayerDialog
          open={layerOpen}
          onOpenChange={setLayerOpen}
          mode={layers.mode}
          flavorCount={layers.flavors}
          fillingCount={layers.fillings}
          flavorOptions={optionsFor(item.fields.find((f) => f.key === 'flavor')!)}
          fillingOptions={layers.fillings ? optionsFor(item.fields.find((f) => f.key === 'filling')!) : []}
          value={layered}
          onSubmit={(v) => {
            setLayered(v)
            setLayerOpen(false)
            clearError('flavor', 'filling')
          }}
        />
      ) : null}
    </form>
  )
}

/** "Available Dec 1 - Dec 31 only!", "Available Nov 28 onwards only!", "Unavailable Dec 23, Dec 24". */
function availabilityNotices(item: ItemDetail, today: string): string[] {
  const out: string[] = []
  const from = item.availableFrom && item.availableFrom > today ? item.availableFrom : null
  const until = item.availableUntil && item.availableUntil >= today ? item.availableUntil : null
  if (from && until) out.push(`Available ${shortDate(from)} - ${shortDate(until)} only!`)
  else if (from) out.push(`Available ${shortDate(from)} onwards only!`)
  else if (until) out.push(`Available until ${shortDate(until)} only!`)
  const closed = item.closedDates.filter((d) => d >= today)
  if (closed.length) out.push(`Unavailable ${closed.map(shortDate).join(', ')}`)
  return out
}

function Gallery({ item }: { item: ItemDetail }) {
  if (!item.images.length) {
    return (
      <div className="flex aspect-square items-center justify-center rounded bg-[#ccc]" aria-hidden>
        <ImageIcon className="size-1/3 text-white" strokeWidth={1.25} />
      </div>
    )
  }
  if (item.images.length === 1) return <img src={item.images[0]} alt={item.name} className="aspect-square w-full rounded object-cover" />
  return (
    <Slider
      label={`${item.name} photos`}
      loop={false}
      slides={item.images.map((src, n) => (
        <img key={src} src={src} alt={`${item.name} (${n + 1} of ${item.images.length})`} draggable={false} className="aspect-square w-full rounded object-cover select-none" />
      ))}
    />
  )
}

/** Long descriptions are cut short with "show more". */
function Description({ paragraphs }: { paragraphs: string[] }) {
  const [more, setMore] = useState(false)
  if (!paragraphs.length) return null
  const long = paragraphs.join(' ').length > 320
  return (
    <div className="my-2">
      <div className={cn('space-y-2 text-[0.9rem] leading-[1.5] tracking-[0.15008px] text-muted', long && !more && 'line-clamp-6')}>
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {long ? (
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="mt-1 text-base text-brand underline underline-offset-2 hover:text-brand-hover">
          {more ? 'show less' : 'show more'}
        </button>
      ) : null}
    </div>
  )
}

/** "Quantity  − 1 +", outlined like the other fields. */
function QuantityField({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const step = 'flex size-10 items-center justify-center rounded-full text-black/55 transition-colors duration-150 hover:enabled:bg-black/5 disabled:text-black/25'
  return (
    <div className="relative flex h-14 w-[125px] shrink-0 items-center justify-between rounded border border-black/23 bg-surface px-1">
      <span className="absolute -top-2 left-2.5 bg-surface px-1 text-xs leading-4 text-muted">Quantity</span>
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1} aria-label="Fewer" className={step}>
        <Minus size={18} />
      </button>
      <input
        aria-label="Quantity"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ''))
          onChange(Math.min(99, Math.max(1, n || 1)))
        }}
        className="w-8 bg-transparent text-center text-base text-ink outline-none"
      />
      <button type="button" onClick={() => onChange(Math.min(99, value + 1))} disabled={value >= 99} aria-label="More" className={step}>
        <Plus size={18} />
      </button>
    </div>
  )
}

function ItemSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="grid gap-8 md:grid-cols-[minmax(0,658fr)_minmax(0,461fr)]">
        <div className="aspect-square animate-pulse rounded bg-black/8" />
        <div className="space-y-4">
          <div className="h-9 w-2/3 animate-pulse rounded bg-black/8" />
          <div className="h-6 w-1/3 animate-pulse rounded-full bg-black/8" />
          <div className="h-24 animate-pulse rounded bg-black/5" />
          <div className="h-40 animate-pulse rounded bg-black/5" />
        </div>
      </div>
    </div>
  )
}

