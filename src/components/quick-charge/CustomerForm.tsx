import { ChevronDown } from 'lucide-react'
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'
import { cn } from '@/lib/cn'
import { countryFlag, countryName, formatPhoneAsTyped, type CustomerChoice } from '@/components/quick-charge/types'

/** Every country, alphabetical by English name. */
const COUNTRIES = getCountries().sort((a, b) => countryName(a).localeCompare(countryName(b)))

const field = (error?: string) =>
  cn(
    'block h-14 w-full rounded border bg-surface px-3.5 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent lg:hover:border-text-faint',
    error ? 'border-danger' : 'border-border',
  )

function ErrorText({ id, error }: { id: string; error?: string }) {
  return error ? (
    <p id={id} className="mt-1 text-xs text-danger">
      {error}
    </p>
  ) : null
}

interface CustomerFormProps {
  value: CustomerChoice
  onChange: (value: CustomerChoice) => void
  errors: Record<string, string>
}

/** Quick Charge step 2: who the sale is for. */
export function CustomerForm({ value, onChange, errors }: CustomerFormProps) {
  const set = <K extends keyof CustomerChoice>(key: K, v: CustomerChoice[K]) => onChange({ ...value, [key]: v })

  /** Keeps digits; a pasted "+44 20 …" switches the country to match. */
  function onPhoneInput(raw: string) {
    if (raw.trim().startsWith('+')) {
      const parsed = parsePhoneNumberFromString(raw)
      if (parsed?.country) return onChange({ ...value, country: parsed.country, phone: parsed.nationalNumber })
    }
    set('phone', raw.replace(/\D/g, '').slice(0, 17))
  }

  return (
    <section aria-label="Customer" className="space-y-6 rounded bg-surface px-4 pt-6 pb-6">
      <div>
        <div className="relative">
          <label htmlFor="qc-phone" className="absolute -top-2 left-6 z-10 bg-surface px-1 text-xs leading-4 text-text">
            Phone
          </label>
          {/* Country: a native select (keyboard, screen reader and phone pickers for free) under a compact flag + code face. */}
          <div className="absolute inset-y-0 left-0 flex w-[5.5rem] items-center">
            <label htmlFor="qc-country" className="sr-only">
              Phone country
            </label>
            <select
              id="qc-country"
              value={value.country}
              onChange={(e) => set('country', e.target.value as CountryCode)}
              className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {countryName(c)} (+{getCountryCallingCode(c)})
                </option>
              ))}
            </select>
            <span
              className="pointer-events-none ml-1 flex h-11 items-center gap-1 rounded px-2 text-base text-text transition-colors duration-150 peer-hover:bg-black/5 peer-focus-visible:outline-2 peer-focus-visible:outline-accent"
              aria-hidden
            >
              <span className="text-lg leading-none">{countryFlag(value.country)}</span>
              <ChevronDown size={14} className="text-text-muted" />
              <span className="tabular">+{getCountryCallingCode(value.country)}</span>
            </span>
          </div>
          <input
            id="qc-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={formatPhoneAsTyped(value.phone, value.country)}
            onChange={(e) => onPhoneInput(e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'qc-phone-error' : undefined}
            className={cn(field(errors.phone), 'pl-[6.25rem]')}
          />
        </div>
        <ErrorText id="qc-phone-error" error={errors.phone} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {(['firstName', 'lastName'] as const).map((key) => {
          const label = key === 'firstName' ? 'First Name' : 'Last Name'
          const id = `qc-${key}`
          return (
            <div key={key}>
              <label htmlFor={id} className="sr-only">
                {label}
              </label>
              <input
                id={id}
                value={value[key]}
                onChange={(e) => set(key, e.target.value)}
                placeholder={label}
                autoComplete={key === 'firstName' ? 'given-name' : 'family-name'}
                maxLength={60}
                aria-invalid={Boolean(errors[key])}
                aria-describedby={errors[key] ? `${id}-error` : undefined}
                className={field(errors[key])}
              />
              <ErrorText id={`${id}-error`} error={errors[key]} />
            </div>
          )
        })}
      </div>

      <div>
        <label htmlFor="qc-email" className="sr-only">
          Email
        </label>
        <input
          id="qc-email"
          type="email"
          value={value.email}
          onChange={(e) => set('email', e.target.value)}
          placeholder="Email"
          autoComplete="email"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'qc-email-error' : undefined}
          className={field(errors.email)}
        />
        <ErrorText id="qc-email-error" error={errors.email} />
      </div>
    </section>
  )
}
