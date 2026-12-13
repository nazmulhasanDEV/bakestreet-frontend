import { useState, type ReactNode } from 'react'
import { Info, Printer, ReceiptText } from 'lucide-react'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { formatAgo, formatLongDateTime } from '@/components/orders/format'
import { usePrintingSettings } from '@/components/orders/useOrders'
import { cn } from '@/lib/cn'
import type { Order, PrintLayout } from '@/types/orders'

type Choice = PrintLayout | 'packing_slip'

function Section({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-md bg-accent-tint text-accent" aria-hidden>
          {icon}
        </span>
        <h3 className="text-base font-semibold text-text">{title}</h3>
      </div>
      <p className="pl-12 text-sm text-text-muted">{description}</p>
      <div className="space-y-3" role="radiogroup" aria-label={title}>
        {children}
      </div>
    </section>
  )
}

function Option({
  value,
  selected,
  disabled,
  title,
  description,
  onSelect,
}: {
  value: Choice
  selected: boolean
  disabled?: boolean
  title: string
  description: string
  onSelect: (value: Choice) => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={() => onSelect(value)}
      className={cn(
        'flex w-full items-center gap-4 rounded border px-6 py-4 text-left transition-colors duration-150',
        selected ? 'border-accent bg-accent-tint/60' : 'border-border lg:hover:border-text-faint',
        'disabled:border-border-subtle disabled:bg-surface',
      )}
    >
      <span
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
          selected ? 'border-accent' : disabled ? 'border-border' : 'border-text-muted',
        )}
        aria-hidden
      >
        {selected ? <span className="size-2.5 rounded-full bg-accent" /> : null}
      </span>
      <span className={cn(disabled && 'opacity-50')}>
        <span className={cn('block text-lg font-semibold', selected ? 'text-accent' : 'text-text')}>{title}</span>
        <span className="block text-sm text-text-muted">{description}</span>
      </span>
    </button>
  )
}

interface PrintOrderDialogProps {
  order: Order
  open: boolean
  onOpenChange: (open: boolean) => void
  onPrint: (layout: PrintLayout) => void
}

export function PrintOrderDialog({ order, open, onOpenChange, onPrint }: PrintOrderDialogProps) {
  const [choice, setChoice] = useState<Choice | null>(null)
  const { data: printing } = usePrintingSettings()
  const receiptReady = printing?.receiptPrinterConfigured ?? false

  const updated = `last updated on ${formatLongDateTime(order.updatedAt)} (${formatAgo(order.updatedAt)})`
  const printed = order.lastPrintedAt
    ? `was last printed on ${formatLongDateTime(order.lastPrintedAt)} (${formatAgo(order.lastPrintedAt)})`
    : 'has not been printed yet'

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setChoice(null)
        onOpenChange(next)
      }}
      title="Print Order"
      footer={
        <button
          type="button"
          disabled={choice === null || choice === 'packing_slip'}
          onClick={() => choice && choice !== 'packing_slip' && onPrint(choice)}
          className="h-11 w-full rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover disabled:bg-border-subtle disabled:text-text-faint disabled:shadow-none lg:hover:enabled:bg-accent-hover"
        >
          Open print preview
        </button>
      }
    >
      <div className="space-y-6 p-6">
        <p className="flex gap-3 rounded bg-info-tint px-4 py-3 text-sm leading-5 text-info">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            This order was {updated} and {printed}.
          </span>
        </p>
        <Section icon={<Printer size={18} />} title="Office Printer" description="Letter-size layout for your regular printer.">
          <Option value="compact" selected={choice === 'compact'} onSelect={setChoice} title="Compact" description="Prints multiple items on one page. Ideal for standard orders." />
          <Option value="expanded" selected={choice === 'expanded'} onSelect={setChoice} title="Expanded" description="Prints each item on a separate page. Ideal for custom orders." />
        </Section>
        <hr className="border-border-subtle" />
        <Section icon={<ReceiptText size={18} />} title="Receipt Printer" description="Thermal prints sent to your configured receipt printer.">
          <Option
            value="packing_slip"
            selected={choice === 'packing_slip'}
            disabled={!receiptReady}
            onSelect={setChoice}
            title="Packing Slip"
            description={receiptReady ? 'A compact slip for the bag.' : 'Requires a receipt printer to be configured.'}
          />
        </Section>
      </div>
    </ResponsiveDialog>
  )
}
