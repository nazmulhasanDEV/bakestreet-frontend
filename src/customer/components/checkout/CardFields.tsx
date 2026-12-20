import { useId } from 'react'
import { CreditCard } from 'lucide-react'
import { cardBrand, cardProblems, COUNTRIES, type CardInput } from '@/customer/lib/card'
import { cn } from '@/lib/cn'

const formatNumber = (v: string) =>
  v
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ')

function formatExpiry(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d
}

export function CardFields({ value, onChange, showErrors }: { value: CardInput; onChange: (card: CardInput) => void; showErrors: boolean }) {
  const id = useId()
  const errors = showErrors ? cardProblems(value) : {}
  const message = errors.number ?? errors.expiry ?? errors.cvc
  const box = (bad?: string) =>
    cn('rounded-[5px] border bg-surface px-3 pt-2 pb-2.5 shadow-[0_1px_1px_rgb(0_0_0/0.03),0_3px_6px_rgb(0_0_0/0.02)] transition-colors duration-150 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25', bad ? 'border-danger' : 'border-[#e6e6e6]')
  const label = 'block text-sm text-[#30313d]'
  const input = 'mt-1 w-full bg-transparent text-base text-[#30313d] outline-none placeholder:text-[#757680]'
  const brand = cardBrand(value.number)
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className={box(errors.number)}>
          <label htmlFor={`${id}-n`} className={label}>
            Card number
          </label>
          <div className="flex items-center gap-2">
            <input id={`${id}-n`} inputMode="numeric" autoComplete="cc-number" placeholder="1234 1234 1234 1234" value={value.number} onChange={(e) => onChange({ ...value, number: formatNumber(e.target.value) })} aria-invalid={Boolean(errors.number)} className={input} />
            <span className="flex shrink-0 gap-1" aria-hidden>
              {brand === 'Card' ? (
                ['VISA', 'MC', 'AMEX'].map((b) => <BrandBadge key={b} name={b} />)
              ) : (
                <BrandBadge name={brand === 'Visa' ? 'VISA' : brand === 'Mastercard' ? 'MC' : brand === 'American Express' ? 'AMEX' : 'UP'} />
              )}
            </span>
          </div>
        </div>
        <div className={box(errors.expiry)}>
          <label htmlFor={`${id}-e`} className={label}>
            Expiration date
          </label>
          <input id={`${id}-e`} inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY" value={value.expiry} onChange={(e) => onChange({ ...value, expiry: formatExpiry(e.target.value) })} aria-invalid={Boolean(errors.expiry)} className={input} />
        </div>
        <div className={box(errors.cvc)}>
          <label htmlFor={`${id}-c`} className={label}>
            Security code
          </label>
          <div className="flex items-center gap-2">
            <input id={`${id}-c`} inputMode="numeric" autoComplete="cc-csc" placeholder="CVC" value={value.cvc} onChange={(e) => onChange({ ...value, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })} aria-invalid={Boolean(errors.cvc)} className={input} />
            <CreditCard size={22} className="shrink-0 text-[#757680]" strokeWidth={1.5} aria-hidden />
          </div>
        </div>
      </div>
      <div className={box()}>
        <label htmlFor={`${id}-k`} className={label}>
          Country
        </label>
        <select id={`${id}-k`} autoComplete="country" value={value.country} onChange={(e) => onChange({ ...value, country: e.target.value })} className={cn(input, 'cursor-pointer')}>
          {COUNTRIES.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {message ? (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      ) : null}
    </div>
  )
}

function BrandBadge({ name }: { name: string }) {
  const style: Record<string, string> = {
    VISA: 'bg-[#1a1f71] text-white italic',
    MC: 'bg-[#252525] text-[#f79e1b]',
    AMEX: 'bg-[#2e77bc] text-white',
    UP: 'bg-[#d10429] text-white',
  }
  return <span className={cn('flex h-5 min-w-8 items-center justify-center rounded-[3px] px-1 text-[9px] font-bold tracking-tight', style[name])}>{name}</span>
}
