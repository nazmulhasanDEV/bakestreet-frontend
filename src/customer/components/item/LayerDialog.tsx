import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { OutlinedSelect, type SelectOption } from '@/customer/components/item/OutlinedSelect'
import { fillingLabel, layerLabel, REQUIRED } from '@/customer/lib/item'

interface LayerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'layer' | 'half'
  flavorCount: number
  fillingCount: number
  flavorOptions: SelectOption[]
  fillingOptions: SelectOption[]
  value: { flavors: string[]; fillings: string[] }
  onSubmit: (value: { flavors: string[]; fillings: string[] }) => void
}

/** "Flavors by Layer" (a flavor per layer, the filling between) or "Half & Half Flavors" (1st / 2nd half). */
export function LayerDialog(props: LayerDialogProps) {
  const { open, onOpenChange, mode } = props
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=open]:animate-[fade-in_200ms_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-4rem)] w-[calc(100vw-4rem)] max-w-[600px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded bg-surface shadow-2xl outline-none data-[state=open]:animate-[fade-in_200ms_ease-out]"
        >
          <Dialog.Title className="flex h-[58px] shrink-0 items-center bg-page px-6 text-base font-medium text-ink">{mode === 'layer' ? 'Flavors by Layer' : 'Half & Half Flavors'}</Dialog.Title>
          {open ? <Body {...props} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Body({ onOpenChange, mode, flavorCount, fillingCount, flavorOptions, fillingOptions, value, onSubmit }: LayerDialogProps) {
  const [flavors, setFlavors] = useState<string[]>(() => Array.from({ length: flavorCount }, (_, n) => value.flavors[n] ?? ''))
  const [fillings, setFillings] = useState<string[]>(() => Array.from({ length: fillingCount }, (_, n) => value.fillings[n] ?? ''))
  const [touched, setTouched] = useState(false)
  const set = (list: string[], n: number, v: string) => list.map((x, i) => (i === n ? v : x))

  // Layer 1, the filling, layer 2, the filling, layer 3…
  const rows: { kind: 'flavor' | 'filling'; n: number }[] = []
  for (let n = 0; n < flavorCount; n++) {
    rows.push({ kind: 'flavor', n })
    if (n < fillingCount) rows.push({ kind: 'filling', n })
  }

  function submit() {
    setTouched(true)
    if (flavors.some((f) => !f) || fillings.some((f) => !f)) return
    onSubmit({ flavors, fillings })
  }

  return (
    <>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pt-8 pb-6">
        {rows.map(({ kind, n }) =>
          kind === 'flavor' ? (
            <OutlinedSelect
              key={`f${n}`}
              label={`${layerLabel(mode, n)} Flavor`}
              required
              options={flavorOptions}
              value={flavors[n] ? [flavors[n]!] : []}
              onChange={(v) => setFlavors((all) => set(all, n, v[0] ?? ''))}
              error={touched && !flavors[n] ? REQUIRED : null}
            />
          ) : (
            <OutlinedSelect
              key={`s${n}`}
              label={fillingLabel(n, fillingCount)}
              required
              options={fillingOptions}
              value={fillings[n] ? [fillings[n]!] : []}
              onChange={(v) => setFillings((all) => set(all, n, v[0] ?? ''))}
              error={touched && !fillings[n] ? REQUIRED : null}
            />
          ),
        )}
      </div>
      <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-black/12 p-2.5">
        <button type="button" onClick={() => onOpenChange(false)} className="h-9 rounded bg-quote text-sm font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-quote-hover">
          Cancel
        </button>
        <button type="button" onClick={submit} className="h-9 rounded bg-brand text-sm font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover">
          Submit
        </button>
      </footer>
    </>
  )
}
