import { useSearchParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Plus, ShoppingBag } from 'lucide-react'
import { Tip } from '@/components/ui/DetailSection'

const addButton =
  'flex h-11 items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md aria-disabled:cursor-default lg:h-9'

const MODES = {
  invoice: {
    title: 'Send Invoice',
    subtitle:
      'Use this for quotes requested via phone, email, social media, or in-store. Includes automated follow-ups, balance payment, reviews and more!',
  },
  order: { title: 'Create Order', subtitle: 'Accept payment for in-store & phone orders' },
} as const

export type CreateMode = keyof typeof MODES

/** /create?type=invoice|order — same builder, different purpose. Plain /create is an invoice. */
export function CreatePage() {
  const [params] = useSearchParams()
  const mode: CreateMode = params.get('type') === 'order' ? 'order' : 'invoice'
  const { title, subtitle } = MODES[mode]

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full space-y-4">
        <header>
          <h1 className="text-[clamp(1.5rem,1.3rem+0.8vw,2rem)] font-bold text-text">{title}</h1>
          <p className="mt-2 text-[15px] leading-6 text-text-muted">{subtitle}</p>
        </header>

        <section aria-label={`${mode === 'order' ? 'Order' : 'Invoice'} items`} className="flex flex-col items-center rounded bg-surface px-6 py-9 text-center">
          <ShoppingBag size={36} strokeWidth={1.5} className="text-text-muted" aria-hidden />
          <p className="mt-3 text-base font-semibold text-text">No items yet!</p>
          <p className="mt-1 text-[15px] text-text-muted">Click the button below to add items</p>
        </section>

        {/* The item pickers aren't designed yet (same as on Edit Order). */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Tip label="Add a custom item: coming soon">
            <button type="button" aria-disabled="true" className={addButton}>
              <Plus size={18} /> Custom item
            </button>
          </Tip>
          <Tip label="Add a standard item: coming soon">
            <button type="button" aria-disabled="true" className={addButton}>
              <Plus size={18} /> Standard item
            </button>
          </Tip>
        </div>
      </div>
    </Tooltip.Provider>
  )
}
