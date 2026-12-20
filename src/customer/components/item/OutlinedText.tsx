import { useId, useState } from 'react'
import { cn } from '@/lib/cn'
import { FloatingLabel } from '@/customer/components/item/OutlinedSelect'

interface OutlinedTextProps {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  maxLength?: number
  multiline?: boolean
  /** Small print under the box (Notes' "At our discretion, …"). */
  helper?: string
  error?: string | null
  fieldRef?: (el: HTMLInputElement | HTMLTextAreaElement | null) => void
  /** For one-line boxes: "number" (Servings), "email", … */
  type?: 'text' | 'number' | 'email'
  name?: string
  inputMode?: 'text' | 'numeric' | 'decimal' | 'email'
  pattern?: string
  autoComplete?: string
  /** Text shown inside the box while it's empty. */
  placeholder?: string
  /** Helper flush with the box's left edge, 4px under it (the zip code on Get Quote). */
  helperFlush?: boolean
}

/** The site's outlined text box (Inscription) or text area (Notes). */
export function OutlinedText({ label, value, onChange, required, maxLength, multiline, helper, error, fieldRef, type = 'text', name, inputMode, pattern, autoComplete, placeholder, helperFlush }: OutlinedTextProps) {
  const id = useId()
  const [focused, setFocused] = useState(false)
  const common = {
    id,
    value,
    maxLength: maxLength || undefined,
    required,
    name,
    'aria-label': label ? undefined : placeholder,
    placeholder: label ? (focused ? placeholder : undefined) : placeholder,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    'aria-invalid': Boolean(error),
    'aria-describedby': error || helper ? `${id}-help` : undefined,
    className: 'w-full bg-transparent text-base text-ink outline-none',
  }
  return (
    <div data-has-help={error || helper ? true : undefined}>
      <div
        className={cn(
          'relative rounded border bg-surface px-3.5 transition-colors duration-150',
          multiline ? 'py-[15.5px]' : 'flex h-14 items-center',
          error ? 'border-danger' : focused ? 'border-brand ring-1 ring-brand' : 'border-black/23 hover:border-ink',
        )}
      >
        {label ? (
          <label htmlFor={id}>
            <FloatingLabel label={label} required={required} raised={focused || Boolean(value)} error={Boolean(error)} focused={focused} />
          </label>
        ) : null}
        {multiline ? (
          <textarea ref={fieldRef} rows={3} onChange={(e) => onChange(e.target.value)} {...common} className={cn(common.className, 'block h-[69px] resize-none leading-[23px]')} />
        ) : (
          <input ref={fieldRef} type={type} inputMode={inputMode} pattern={pattern} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} {...common} />
        )}
      </div>
      {error || helper ? (
        <p id={`${id}-help`} role={error ? 'alert' : undefined} className={cn(helperFlush ? 'mt-1' : 'mx-3.5 mt-[3px]', 'text-xs leading-[1.66] tracking-[0.03333em]', error ? 'text-danger' : 'text-muted')}>
          {error ?? helper}
        </p>
      ) : null}
    </div>
  )
}
