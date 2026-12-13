import { formatPhoneInput } from '@/customer/lib/checkout'

interface PhoneFieldProps {
  id: string
  /** "Phone" at checkout, "Mobile" on Get Quote. */
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

/** The site's US phone box: 🇺🇸 ▾ and "+1 (610) 525-4139" formatted as it's typed, with the label on the border. */
export function PhoneField({ id, label, value, onChange, placeholder = '+1 (702) 123-4567' }: PhoneFieldProps) {
  return (
    <div className="relative flex h-[57px] items-center gap-2 rounded-[5px] border border-[#cacaca] bg-surface pr-3.5 pl-[11px] transition-colors duration-150 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand hover:border-ink">
      <label htmlFor={id} className="absolute -top-[7px] left-[25px] bg-surface px-[5px] text-[13px] leading-[1.5] text-ink">
        {label}
      </label>
      <span className="flex shrink-0 items-center gap-1 text-base" aria-hidden>
        🇺🇸 <span className="text-[10px] text-black/55">▾</span>
      </span>
      <input id={id} type="tel" inputMode="tel" autoComplete="tel" placeholder={placeholder} value={value} onChange={(e) => onChange(formatPhoneInput(e.target.value))} className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none" />
    </div>
  )
}
