import { useId, useRef, useState, type ReactNode } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ArrowLeft, Check, ChevronDown, Loader2 } from 'lucide-react'
import { useStores } from '@/components/orders/useOrders'
import { LoadError } from '@/components/reports/pieces'
import { StaffAvatar } from '@/components/staff/StaffAvatar'
import { useDeactivateStaff, useStaffMember, useUpdateStaff } from '@/components/staff/useStaff'
import { Button } from '@/components/ui/Button'
import { FullScreenLayer } from '@/components/ui/FullScreenLayer'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { shrinkImage } from '@/lib/image'
import { ApiError } from '@/services/http'
import { PHOTO_MAX_BYTES } from '@/types/photos'
import { ROLE_NAMES, type StaffMember, type UpdateStaffRequest } from '@/types/staff'

/** Edit Staff, over the whole app: photo, access code and stores; name, role and email are only shown. */
export function EditStaff({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: member, error, refetch, isRefetching } = useStaffMember(id)
  const gone = error instanceof ApiError && (error.status === 404 || error.status === 403)

  return (
    <FullScreenLayer label="Edit Staff">
      <header className="flex h-14 shrink-0 items-center gap-2 bg-border-subtle px-1 lg:px-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to staff"
          className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-medium text-text">Edit Staff</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:px-8">
        {member?.canEdit ? (
          <StaffForm key={member.id} member={member} onClose={onClose} />
        ) : member || gone ? (
          <p role="alert" className="rounded bg-surface px-6 py-12 text-center text-sm text-text">
            {member ? "Another owner's account can't be changed here." : error?.message}
          </p>
        ) : error ? (
          <LoadError what="staff account" error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : (
          <div className={columns} aria-busy="true" aria-label="Loading staff account">
            <Skeleton className="mx-auto aspect-square w-full max-w-60 rounded md:max-w-none" />
            <Skeleton className="h-[480px] rounded" />
          </div>
        )}
      </div>
    </FullScreenLayer>
  )
}

const columns = 'grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8'
const box = 'flex min-h-14 w-full items-center rounded border px-3 text-base'

function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm text-text-muted">
        {label}
      </label>
      {children}
      {error || hint ? (
        <p id={`${htmlFor}-note`} role={error ? 'alert' : undefined} className={cn('mt-1 px-3 text-xs', error ? 'text-danger' : 'text-text-muted')}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  )
}

function StaffForm({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const id = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const { data: storeData, isError: storesFailed } = useStores()
  const save = useUpdateStaff(member.id)
  const [code, setCode] = useState(member.accessCode ?? '')
  const [storeIds, setStoreIds] = useState(member.stores.map((s) => s.id))
  const [photo, setPhoto] = useState<UpdateStaffRequest['photo']>()
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string>()
  const [confirming, setConfirming] = useState(false)

  const stores = storeData?.stores ?? member.stores
  const chosen = stores.filter((s) => storeIds.includes(s.id)).map((s) => s.name)

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    setPhotoError(null)
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setPhotoError('Use a JPEG or PNG photo.')
    if (file.size > PHOTO_MAX_BYTES) return setPhotoError('That photo is too large. Use one under 10 MB.')
    try {
      setPhoto(await shrinkImage(file, 600))
    } catch {
      setPhotoError("Couldn't read this photo.")
    }
  }

  function submit() {
    if (code && code.length !== 4) return setCodeError('Enter exactly 4 digits.')
    save.mutate(
      { accessCode: code, storeIds, ...(photo ? { photo } : {}) },
      { onSuccess: onClose, onError: (e) => setCodeError(e instanceof ApiError ? e.fieldErrors?.accessCode : undefined) },
    )
  }

  const readOnly = (name: string, label: string, value: string) => (
    <Field label={label} htmlFor={`${id}-${name}`}>
      <input id={`${id}-${name}`} value={value} disabled className={cn(box, 'border-border-subtle bg-bg text-text-muted')} />
    </Field>
  )

  return (
    <div className={columns}>
      <div className="mx-auto w-full max-w-60 self-start md:max-w-none">
        <div className="overflow-hidden rounded">
          <StaffAvatar member={member} photoUrl={photo?.dataUrl ?? member.photoUrl} square />
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mt-2 h-11 w-full rounded bg-border-subtle text-sm font-medium tracking-wide text-text uppercase transition-colors duration-150 active:bg-border lg:hover:bg-border"
        >
          Upload
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          aria-label="Photo"
          className="hidden"
          onChange={(e) => {
            void pickPhoto(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        {photoError ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {photoError}
          </p>
        ) : null}
      </div>

      <div>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="space-y-4 rounded bg-surface p-4 lg:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {readOnly('first', 'First Name', member.firstName)}
            {readOnly('last', 'Last Name', member.lastName)}
          </div>
          {readOnly('role', 'Role', ROLE_NAMES[member.role])}
          {readOnly('email', 'Email', member.email)}
          <Field label="Access Code" htmlFor={`${id}-code`} hint="Optional 4-digit code for POS / KDS login" error={codeError}>
            <input
              id={`${id}-code`}
              value={code}
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              onChange={(e) => {
                setCode(e.target.value.replace(/[^0-9]/g, ''))
                setCodeError(undefined)
              }}
              aria-invalid={Boolean(codeError)}
              aria-describedby={`${id}-code-note`}
              className={cn(box, 'bg-surface text-text outline-none transition-colors duration-150 focus:border-accent', codeError ? 'border-danger' : 'border-border')}
            />
          </Field>
          <Field label="Store Locations" htmlFor={`${id}-stores`} error={save.error instanceof ApiError ? save.error.fieldErrors?.storeIds : undefined}>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger
                id={`${id}-stores`}
                aria-label={`Store Locations: ${chosen.join(', ') || 'none'}`}
                className={cn(box, 'group cursor-pointer justify-between gap-3 border-border bg-surface py-2 text-left text-text transition-colors duration-150 data-[state=open]:border-accent lg:hover:border-text-faint')}
              >
                <span className="min-w-0">{chosen.join(', ')}</span>
                <ChevronDown size={20} className="shrink-0 text-text-muted transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="start" sideOffset={4} className="z-[60] w-[var(--radix-dropdown-menu-trigger-width)] rounded bg-surface py-2 shadow-lg">
                  {stores.length === 0 ? (
                    <p className="px-4 py-2 text-sm text-text-muted">{storesFailed ? "Couldn't load the stores." : storeData ? 'Your bakery has no stores yet.' : 'Loading…'}</p>
                  ) : (
                    stores.map((s) => (
                      <DropdownMenu.CheckboxItem
                        key={s.id}
                        checked={storeIds.includes(s.id)}
                        // Stays open so several can be picked.
                        onSelect={(e) => e.preventDefault()}
                        onCheckedChange={(on) => setStoreIds((ids) => (on ? [...ids, s.id] : ids.filter((x) => x !== s.id)))}
                        className="flex min-h-11 cursor-pointer items-center gap-3 px-4 text-base text-text outline-none data-[highlighted]:bg-black/5 data-[state=checked]:bg-accent-tint/60"
                      >
                        <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>
                          {storeIds.includes(s.id) ? <Check size={16} className="text-accent" /> : null}
                        </span>
                        {s.name}
                      </DropdownMenu.CheckboxItem>
                    ))
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </Field>
          {save.error && !codeError ? (
            <p role="alert" className="text-sm text-danger">
              {save.error.message}
            </p>
          ) : null}
          <Button type="submit" disabled={save.isPending} className="h-12 w-full rounded tracking-wide uppercase">
            {save.isPending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
            Save
          </Button>
        </form>
        {member.canDeactivate ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="mx-auto mt-4 flex h-11 items-center rounded px-4 text-sm font-medium tracking-wide text-danger uppercase transition-colors duration-150 active:bg-danger-tint lg:hover:bg-danger-tint"
          >
            Deactivate account
          </button>
        ) : null}
      </div>
      <DeactivateDialog member={member} open={confirming} onOpenChange={setConfirming} onDone={onClose} />
    </div>
  )
}

function DeactivateDialog({ member, open, onOpenChange, onDone }: { member: StaffMember; open: boolean; onOpenChange: (open: boolean) => void; onDone: () => void }) {
  const deactivate = useDeactivateStaff(member.id)
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Deactivate account"
      className="md:max-w-[440px]"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" className="h-11" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="h-11 bg-danger hover:bg-danger/90" disabled={deactivate.isPending} onClick={() => deactivate.mutate(undefined, { onSuccess: onDone })}>
            Deactivate
          </Button>
        </div>
      }
    >
      <p className="px-6 py-5 text-base text-text">
        {member.firstName} {member.lastName} will be logged out right away and won't be able to log in or use their access code.
      </p>
      {deactivate.error ? (
        <p role="alert" className="px-6 pb-4 text-sm text-danger">
          {deactivate.error.message}
        </p>
      ) : null}
    </ResponsiveDialog>
  )
}
