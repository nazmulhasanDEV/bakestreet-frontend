import { useId, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Camera, Check, Info, List, Pencil, Plus, Trash2, Type, X } from 'lucide-react'
import { FIELD_KIND_LABEL, FIELD_PRESETS, optionPriceLabel, type FieldDef, type FieldPreset } from '@/components/catalog/fields'
import { parseFee } from '@/components/quick-charge/types'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Switch } from '@/components/ui/Switch'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'

type Step = 1 | 2 | 3

const newKey = () => Math.random().toString(36).slice(2, 9)

/** What Inscription and Notes start with, as in the bakery's app. */
const TEXT_DEFAULTS = {
  inscription: { maxLength: 75, description: 'Add a greeting like "Happy Birthday", a name like "Alice" or a number like "4"' },
  notes: { maxLength: 150, description: 'At our discretion, we will try to accommodate your request on a best-effort basis.' },
} as const
type Kind = FieldDef['kind']

const KIND_GROUPS: { kind: Kind; title: string; hint: string; icon: ReactNode }[] = [
  { kind: 'selection', title: 'Selection Field', hint: 'Allow customers to choose from a list of options', icon: <List size={20} aria-hidden /> },
  { kind: 'photo', title: 'Photo Field', hint: 'Allow customers to upload photo(s)', icon: <Camera size={20} aria-hidden /> },
  { kind: 'text', title: 'Text Field', hint: 'Allow customers to type something', icon: <Type size={20} aria-hidden /> },
]

const outlined = (error?: boolean) =>
  cn(
    'block h-14 w-full rounded border bg-surface px-3.5 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent lg:hover:border-text-faint',
    error ? 'border-danger' : 'border-border',
  )

function Labelled({ id, label, children, error, hint }: { id: string; label: string; children: ReactNode; error?: string | null; hint?: string }) {
  return (
    <div>
      <div className="relative">
        <label htmlFor={id} className={cn('absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4', error ? 'text-danger' : 'text-text-muted')}>
          {label}
        </label>
        {children}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 px-3.5 text-xs text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

function Stepper({ step, steps }: { step: Step; steps: string[] }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Steps">
      {steps.map((label, i) => {
        const n = (i + 1) as Step
        const done = n < step
        const current = n === step
        return (
          <li key={label} className={cn('flex min-w-0 items-center gap-2', i < steps.length - 1 && 'flex-1')} aria-current={current ? 'step' : undefined}>
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-xs text-white',
                done || current ? 'bg-accent' : 'bg-text-faint',
              )}
              aria-hidden
            >
              {done ? <Check size={14} strokeWidth={3} /> : n}
            </span>
            <span className={cn('truncate text-sm', current || done ? 'font-medium text-text' : 'text-text-muted', !current && 'hidden sm:inline')}>
              {label}
              {done ? <span className="sr-only"> (done)</span> : null}
            </span>
            {i < steps.length - 1 ? <span className="h-px min-w-4 flex-1 bg-border" aria-hidden /> : null}
          </li>
        )
      })}
    </ol>
  )
}

type OptionValue = { name: string; description: string; surcharge: number; percent: number }


/** A pair of radio cards ("Free | Upcharge", "Fixed | Percentage"). */
function ChoiceCards<T extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="text-[11px] tracking-widest text-text-muted uppercase">{legend}</legend>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded border px-3.5 text-[15px] font-medium text-text transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent',
              value === o.value ? 'border-accent' : 'border-border lg:hover:border-text-faint',
            )}
          >
            {o.label}
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="size-5 accent-accent" />
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** "Add Flavor Option": name, description and pricing (free, fixed upcharge or a percent of the size's price). */
function OptionDialog({
  fieldName,
  initial,
  taken,
  onClose,
  onConfirm,
}: {
  fieldName: string
  initial: OptionValue | null
  taken: string[]
  onClose: () => void
  onConfirm: (option: OptionValue) => void
}) {
  const id = useId()
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [pricing, setPricing] = useState<'free' | 'upcharge'>(initial && (initial.surcharge > 0 || initial.percent > 0) ? 'upcharge' : 'free')
  const [upchargeType, setUpchargeType] = useState<'fixed' | 'percent'>(initial && initial.percent > 0 ? 'percent' : 'fixed')
  const [amount, setAmount] = useState(initial ? (initial.percent > 0 ? String(initial.percent) : initial.surcharge > 0 ? (initial.surcharge / 100).toFixed(2) : '') : '')
  const [touched, setTouched] = useState(false)

  const cents = upchargeType === 'fixed' ? parseFee(amount) : null
  const percent = upchargeType === 'percent' && /^\d+(\.\d{1,2})?$/.test(amount.trim()) ? Number(amount.trim()) : null
  const nameError = !name.trim() ? 'Name is required.' : name.trim().length > 80 ? 'Keep it under 80 characters.' : taken.includes(name.trim().toLowerCase()) ? `${fieldName} already has this option.` : null
  const amountError =
    pricing === 'free'
      ? null
      : upchargeType === 'fixed'
        ? !amount.trim() || cents === null || cents === 0
          ? 'Enter the upcharge, e.g. 2.50.'
          : cents > 1_000_000
            ? 'Up to $10,000.00.'
            : null
        : percent === null || percent === 0
          ? 'Enter a percentage, e.g. 10.'
          : percent > 100
            ? 'Up to 100%.'
            : null

  function save() {
    setTouched(true)
    if (nameError || amountError) return
    onConfirm({
      name: name.trim(),
      description: description.trim(),
      surcharge: pricing === 'upcharge' && upchargeType === 'fixed' ? cents! : 0,
      percent: pricing === 'upcharge' && upchargeType === 'percent' ? percent! : 0,
    })
  }

  const floatLabel = (filled: boolean, error?: boolean) =>
    cn(
      'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 transition-all duration-150',
      filled ? '-top-2 text-[11px] leading-4' : 'top-1/2 -translate-y-1/2 text-base peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-4',
      error ? 'text-danger' : 'text-text-muted',
    )

  return (
    <ResponsiveDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`${initial ? 'Edit' : 'Add'} ${fieldName} Option`}
      footer={
        <button
          type="button"
          onClick={save}
          className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:h-10 lg:hover:bg-accent-hover"
        >
          Save
        </button>
      }
    >
      <form
        className="space-y-5 px-6 py-6"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div>
          <div className="relative">
            <input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              aria-invalid={Boolean(touched && nameError)}
              aria-describedby={touched && nameError ? `${id}-name-error` : undefined}
              className={cn('peer', outlined(Boolean(touched && nameError)))}
            />
            <label htmlFor={`${id}-name`} className={floatLabel(Boolean(name), Boolean(touched && nameError))}>
              Name *
            </label>
          </div>
          {touched && nameError ? (
            <p id={`${id}-name-error`} className="mt-1 text-xs text-danger">
              {nameError}
            </p>
          ) : null}
        </div>
        <div>
          <div className="relative">
            <input
              id={`${id}-description`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={120}
              aria-describedby={`${id}-description-hint`}
              className={cn('peer', outlined())}
            />
            <label htmlFor={`${id}-description`} className={floatLabel(Boolean(description))}>
              Description (optional)
            </label>
          </div>
          <p id={`${id}-description-hint`} className="mt-1 px-3.5 text-xs text-text-muted">
            A short description to help customers compare options
          </p>
        </div>
        <ChoiceCards
          name={`${id}-pricing`}
          legend="Pricing"
          value={pricing}
          onChange={setPricing}
          options={[
            { value: 'free', label: 'Free' },
            { value: 'upcharge', label: 'Upcharge' },
          ]}
        />
        {pricing === 'upcharge' ? (
          <>
            <ChoiceCards
              name={`${id}-type`}
              legend="Upcharge Type"
              value={upchargeType}
              onChange={(v) => {
                setUpchargeType(v)
                setAmount('')
              }}
              options={[
                { value: 'fixed', label: 'Fixed' },
                { value: 'percent', label: 'Percentage' },
              ]}
            />
            <div>
              <div className="relative">
                <label htmlFor={`${id}-amount`} className={cn('absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4', touched && amountError ? 'text-danger' : 'text-text-muted')}>
                  Upcharge Amount *
                </label>
                {upchargeType === 'fixed' ? (
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-lg text-text-muted" aria-hidden>
                    $
                  </span>
                ) : (
                  <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-lg text-text-muted" aria-hidden>
                    %
                  </span>
                )}
                <input
                  id={`${id}-amount`}
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  aria-invalid={Boolean(touched && amountError)}
                  aria-describedby={`${id}-amount-hint`}
                  className={cn(outlined(Boolean(touched && amountError)), upchargeType === 'fixed' ? 'pl-7' : 'pr-9')}
                />
              </div>
              <p id={`${id}-amount-hint`} className={cn('mt-1 px-3.5 text-xs', touched && amountError ? 'text-danger' : 'text-text-muted')}>
                {touched && amountError ? amountError : upchargeType === 'percent' ? 'A percent of the chosen size’s price.' : 'Added to the price when this option is picked.'}
              </p>
            </div>
          </>
        ) : null}
        <button type="submit" hidden tabIndex={-1} aria-hidden />
      </form>
    </ResponsiveDialog>
  )
}

interface AddFieldDialogProps {
  /** Editing a field already on the item (opens on Field Settings). */
  initial: FieldDef | null
  /** Names of the item's other fields (lower case), so presets and names aren't repeated. */
  takenNames: string[]
  /** An item can have one photo field. */
  hasPhotoField: boolean
  onClose: () => void
  onSave: (field: FieldDef) => void
}

/** "Add Field": 1 Field Type → 2 Field Settings → 3 Field Options (selection fields only). */
export function AddFieldDialog({ initial, takenNames, hasPhotoField, onClose, onSave }: AddFieldDialogProps) {
  const id = useId()
  const [step, setStep] = useState<Step>(initial ? 2 : 1)
  const [preset, setPreset] = useState<FieldPreset | 'custom' | null>(null)
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'selection')
  const [textType, setTextType] = useState<'inscription' | 'notes'>(initial?.kind === 'text' ? initial.textType : 'notes')
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [required, setRequired] = useState(initial?.required ?? true)
  const [multiple, setMultiple] = useState(initial?.kind === 'selection' ? initial.multiple : false)
  const [maxPhotos, setMaxPhotos] = useState(initial?.kind === 'photo' ? String(initial.maxPhotos) : '1')
  const [maxLength, setMaxLength] = useState(initial?.kind === 'text' ? String(initial.maxLength) : '150')
  const [photoSurcharge, setPhotoSurcharge] = useState<'none' | 'have'>(initial?.kind === 'photo' && initial.surcharge > 0 ? 'have' : 'none')
  const [surchargeText, setSurchargeText] = useState(initial?.kind === 'photo' && initial.surcharge > 0 ? (initial.surcharge / 100).toFixed(2) : '')
  const [options, setOptions] = useState<(OptionValue & { key: string })[]>(
    initial?.kind === 'selection' ? initial.options.map((o, i) => ({ ...o, key: `o${i}` })) : [],
  )
  const [touched, setTouched] = useState(false)
  const [optionDialog, setOptionDialog] = useState<{ key: string | null } | null>(null)

  const steps = ['Field Type', 'Field Settings', 'Field Options']
  const nameError = !name.trim()
    ? 'Field name is required.'
    : name.trim().length > 40
      ? 'Keep it under 40 characters.'
      : name.trim().toLowerCase() === 'size'
        ? 'Sizes go under Variant Pricing.'
        : takenNames.includes(name.trim().toLowerCase())
          ? 'This item already has a field with this name.'
          : null
  const isTaken = (p: FieldPreset) => takenNames.includes(p.name.toLowerCase()) || (p.kind === 'photo' && hasPhotoField)

  function choose(p: FieldPreset | 'custom') {
    setPreset(p)
    const k = p === 'custom' ? 'selection' : p.kind
    setKind(k)
    setName(p === 'custom' ? '' : p.name)
    // As in the bakery's app: choices are required by default, photos and text aren't.
    setRequired(k === 'selection')
    setDescription(p !== 'custom' && p.kind === 'text' ? TEXT_DEFAULTS[p.textType].description : '')
    if (p !== 'custom' && p.kind === 'text') {
      setTextType(p.textType)
      setMaxLength(String(TEXT_DEFAULTS[p.textType].maxLength))
    }
  }

  const photosN = /^\d+$/.test(maxPhotos) ? Number(maxPhotos) : NaN
  const lengthN = /^\d+$/.test(maxLength) ? Number(maxLength) : NaN
  const surchargeCents = parseFee(surchargeText)
  const settingsErrors = {
    maxPhotos: kind === 'photo' && (Number.isNaN(photosN) || photosN < 1 || photosN > 10) ? 'Enter 1 to 10.' : null,
    maxLength: kind === 'text' && (Number.isNaN(lengthN) || lengthN < 1 || lengthN > 500) ? 'Enter 1 to 500.' : null,
    surcharge:
      kind === 'photo' && photoSurcharge === 'have'
        ? !surchargeText.trim() || surchargeCents === null || surchargeCents === 0
          ? 'Enter the surcharge, e.g. 5.00.'
          : surchargeCents > 1_000_000
            ? 'Up to $10,000.00.'
            : null
        : null,
  }
  const settingsOk = !nameError && !settingsErrors.maxPhotos && !settingsErrors.maxLength && !settingsErrors.surcharge

  function finish() {
    setTouched(true)
    if (!settingsOk) return setStep(2)
    // As in the bakery's app, a selection field can be saved before its options are added (the item then asks for them).
    const base = { key: initial?.key ?? newKey(), name: name.trim(), description: description.trim(), required }
    onSave(
      kind === 'selection'
        ? { ...base, kind, multiple, options: options.map(({ key: _key, ...o }) => o) }
        : kind === 'photo'
          ? { ...base, kind, maxPhotos: photosN, surcharge: photoSurcharge === 'have' ? surchargeCents! : 0 }
          : { ...base, kind, textType, maxLength: lengthN },
    )
  }

  function next() {
    if (step === 1) {
      if (preset) setStep(2)
      return
    }
    setTouched(true)
    if (!settingsOk) return
    setTouched(false)
    setStep(3)
  }

  // Editing starts on Field Settings, so there's nothing to go back to there.
  const showBack = step > 1 && !(initial && step === 2)
  const lastStep = step === 3
  // "Add Field: Filling" once there's a name; a custom field starts as plain "Add Field".
  const heading = `${initial ? 'Edit' : 'Add'} Field${step > 1 && name.trim() ? `: ${name.trim()}` : ''}`
  const optionBeingEdited = optionDialog?.key ? options.find((o) => o.key === optionDialog.key) : null

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'support-panel-in fixed z-[60] flex flex-col overflow-clip bg-surface shadow-2xl outline-none',
            'inset-0 pt-[env(safe-area-inset-top)]',
            'md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(46rem,calc(100dvh-3rem))] md:w-[min(56rem,calc(100vw-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded md:pt-0',
          )}
        >
          <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-bg py-2 pr-2 pl-4 md:pl-6">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-base font-semibold text-text">{heading}</Dialog.Title>
              {step > 1 ? <p className="text-[11px] tracking-widest text-text-muted uppercase">{FIELD_KIND_LABEL[kind]}</p> : null}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
            >
              <X size={20} />
            </Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-4 py-6 md:px-6">
            <Stepper step={step} steps={steps} />

            {step === 1 ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-text">Choose a field type to add</h3>
                  <button
                    type="button"
                    onClick={() => {
                      choose('custom')
                      setStep(2)
                    }}
                    className="flex h-11 items-center gap-2 rounded border border-border px-4 text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/5 lg:h-9 lg:hover:bg-bg"
                  >
                    <Plus size={16} /> Custom field
                  </button>
                </div>
                {KIND_GROUPS.map((g) => (
                  <fieldset key={g.kind}>
                    <legend className="flex items-center gap-3 text-[15px] font-semibold text-text">
                      <span className="text-text-muted">{g.icon}</span>
                      {g.title}
                    </legend>
                    <p className="mt-0.5 text-sm text-text-muted">{g.hint}</p>
                    <div className="mt-2">
                      {FIELD_PRESETS.filter((p) => p.kind === g.kind).map((p) => {
                        const taken = isTaken(p)
                        return (
                          <label key={p.name} className={cn('flex min-h-11 w-fit items-center gap-3 text-[15px] text-text', taken ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}>
                            <input
                              type="radio"
                              name={`${id}-preset`}
                              checked={preset !== 'custom' && preset?.name === p.name}
                              disabled={taken}
                              onChange={() => choose(p)}
                              className="size-5 accent-accent"
                            />
                            {p.name}
                            {taken ? <span className="text-xs text-text-muted">(already added)</span> : null}
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            ) : step === 2 ? (
              <div className="grid gap-6 md:grid-cols-2">
                {/* The label sits inside while the name is empty (a new custom field), and moves up on focus or once typed. */}
                <div>
                  <div className="relative">
                    <input
                      id={`${id}-name`}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={60}
                      aria-invalid={Boolean(touched && nameError)}
                      aria-describedby={touched && nameError ? `${id}-name-error` : undefined}
                      className={cn('peer', outlined(Boolean(touched && nameError)))}
                    />
                    <label
                      htmlFor={`${id}-name`}
                      className={cn(
                        'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 transition-all duration-150',
                        name
                          ? '-top-2 text-[11px] leading-4'
                          : 'top-1/2 -translate-y-1/2 text-base peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-4',
                        touched && nameError ? 'text-danger' : 'text-text-muted',
                      )}
                    >
                      Field Name
                    </label>
                  </div>
                  {touched && nameError ? (
                    <p id={`${id}-name-error`} className="mt-1 text-xs text-danger">
                      {nameError}
                    </p>
                  ) : null}
                </div>
                {kind === 'selection' ? (
                  <Labelled id={`${id}-type`} label="Selection Type">
                    <select id={`${id}-type`} value={multiple ? 'multiple' : 'single'} onChange={(e) => setMultiple(e.target.value === 'multiple')} className={cn(outlined(), 'cursor-pointer')}>
                      <option value="single">Allow Single Selection</option>
                      <option value="multiple">Allow Multiple Selections</option>
                    </select>
                  </Labelled>
                ) : kind === 'photo' ? (
                  <Labelled id={`${id}-max`} label="Max photos" error={touched ? settingsErrors.maxPhotos : null}>
                    <input
                      id={`${id}-max`}
                      inputMode="numeric"
                      value={maxPhotos}
                      onChange={(e) => setMaxPhotos(e.target.value.replace(/\D/g, '').slice(0, 2))}
                      aria-invalid={Boolean(touched && settingsErrors.maxPhotos)}
                      className={outlined(Boolean(touched && settingsErrors.maxPhotos))}
                    />
                  </Labelled>
                ) : (
                  <Labelled id={`${id}-max`} label="Max length (characters)" error={touched ? settingsErrors.maxLength : null}>
                    <input
                      id={`${id}-max`}
                      inputMode="numeric"
                      value={maxLength}
                      onChange={(e) => setMaxLength(e.target.value.replace(/\D/g, '').slice(0, 3))}
                      aria-invalid={Boolean(touched && settingsErrors.maxLength)}
                      className={outlined(Boolean(touched && settingsErrors.maxLength))}
                    />
                  </Labelled>
                )}
                <div>
                  <div className="relative">
                    <input
                      id={`${id}-description`}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      maxLength={200}
                      aria-describedby={`${id}-description-hint`}
                      className={cn('peer', outlined())}
                    />
                    <label
                      htmlFor={`${id}-description`}
                      className={cn(
                        'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 text-text-muted transition-all duration-150',
                        description
                          ? '-top-2 text-[11px] leading-4'
                          : 'top-1/2 -translate-y-1/2 text-base peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-4',
                      )}
                    >
                      Description (optional)
                    </label>
                  </div>
                  <p id={`${id}-description-hint`} className="mt-1 px-3.5 text-xs text-text-muted">
                    A short description to help guide customers what this field is about
                  </p>
                </div>
                <div className="flex items-start pt-1.5">
                  <Switch checked={required} onChange={setRequired}>
                    Field is Required
                  </Switch>
                </div>
                {kind === 'photo' ? (
                  <>
                    <Labelled id={`${id}-upload`} label="Photo upload">
                      <select
                        id={`${id}-upload`}
                        value={photoSurcharge}
                        onChange={(e) => setPhotoSurcharge(e.target.value as 'none' | 'have')}
                        className={cn(outlined(), 'cursor-pointer')}
                      >
                        <option value="none">No Surcharge</option>
                        <option value="have">Have Surcharge For Photo Upload</option>
                      </select>
                    </Labelled>
                    {photoSurcharge === 'have' ? (
                      <Labelled id={`${id}-surcharge`} label="Surcharge *" error={touched ? settingsErrors.surcharge : null} hint="Added to the price once a photo is attached.">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-text-muted" aria-hidden>
                          $
                        </span>
                        <input
                          id={`${id}-surcharge`}
                          inputMode="decimal"
                          value={surchargeText}
                          onChange={(e) => setSurchargeText(e.target.value)}
                          placeholder="0.00"
                          autoFocus
                          aria-invalid={Boolean(touched && settingsErrors.surcharge)}
                          className={cn(outlined(Boolean(touched && settingsErrors.surcharge)), 'pl-7')}
                        />
                      </Labelled>
                    ) : null}
                  </>
                ) : null}
              </div>
            ) : kind !== 'selection' ? (
              // Photo and text fields have no options to list; step 3 confirms what will be saved.
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-text">Field Options</h3>
                  <p className="text-sm text-text-muted">{kind === 'photo' ? 'Photo fields have no options to add.' : 'Text fields have no options to add.'} Check the settings and save.</p>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded border border-border-subtle px-4 py-3 text-sm">
                  <dt className="text-text-muted">Field name</dt>
                  <dd className="text-text">{name.trim()}</dd>
                  {description.trim() ? (
                    <>
                      <dt className="text-text-muted">Description</dt>
                      <dd className="text-text">{description.trim()}</dd>
                    </>
                  ) : null}
                  <dt className="text-text-muted">{kind === 'photo' ? 'Max photos' : 'Max length'}</dt>
                  <dd className="text-text tabular">{kind === 'photo' ? photosN : `${lengthN} characters`}</dd>
                  {kind === 'photo' ? (
                    <>
                      <dt className="text-text-muted">Photo upload</dt>
                      <dd className="text-text">{photoSurcharge === 'have' && surchargeCents ? `${formatMoney(surchargeCents)} surcharge` : 'No surcharge'}</dd>
                    </>
                  ) : null}
                  <dt className="text-text-muted">Required</dt>
                  <dd className="text-text">{required ? 'Yes' : 'No'}</dd>
                </dl>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-text">Field Options</h3>
                    <p className="text-sm text-text-muted">Define the options for this field.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOptionDialog({ key: null })}
                    className="flex h-11 items-center gap-2 rounded border border-border px-4 text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/5 lg:h-9 lg:hover:bg-bg"
                  >
                    <Plus size={16} /> Add option
                  </button>
                </div>
                {options.length === 0 ? (
                  <p className="flex items-center gap-3 rounded bg-info-tint px-4 py-3 text-sm text-info">
                    <Info size={18} className="shrink-0" aria-hidden />
                    {`Click + to add options for ${name.trim()}.`}
                  </p>
                ) : (
                  <ul className="divide-y divide-border-subtle rounded border border-border-subtle" aria-label={`${name.trim()} options`}>
                    {options.map((o) => (
                      <li key={o.key} className="flex items-center gap-2 py-1.5 pr-2 pl-4">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] text-text">{o.name}</span>
                          {o.description ? <span className="block text-xs text-text-muted">{o.description}</span> : null}
                        </span>
                        <span className="text-sm text-text-muted tabular">{optionPriceLabel(o)}</span>
                        <button
                          type="button"
                          onClick={() => setOptionDialog({ key: o.key })}
                          aria-label={`Edit option ${o.name}`}
                          className="ml-2 flex size-11 items-center justify-center rounded-full text-accent transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setOptions((all) => all.filter((x) => x.key !== o.key))}
                          aria-label={`Remove option ${o.name}`}
                          className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
                        >
                          <Trash2 size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <footer className="grid shrink-0 grid-cols-2 gap-4 border-t border-border-subtle px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:px-6">
            {showBack ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as Step)}
                className="h-11 rounded border border-border text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/5 lg:h-10 lg:hover:bg-bg"
              >
                Back
              </button>
            ) : null}
            <button
              type="button"
              onClick={lastStep ? finish : next}
              disabled={(step === 1 && !preset) || (step === 2 && !name.trim())}
              className={cn(
                'flex h-11 items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none lg:h-10 lg:hover:enabled:bg-accent-hover',
                !showBack && 'col-span-2',
              )}
            >
              {lastStep ? 'Save' : 'Next'}
            </button>
          </footer>

          {optionDialog ? (
            <OptionDialog
              fieldName={name.trim() || 'This field'}
              initial={optionBeingEdited ?? null}
              taken={options.filter((o) => o.key !== optionDialog.key).map((o) => o.name.toLowerCase())}
              onClose={() => setOptionDialog(null)}
              onConfirm={(value) => {
                setOptions((all) => (optionDialog.key ? all.map((o) => (o.key === optionDialog.key ? { ...o, ...value } : o)) : [...all, { key: newKey(), ...value }]))
                setOptionDialog(null)
              }}
            />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
