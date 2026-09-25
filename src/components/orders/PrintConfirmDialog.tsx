import { Loader2 } from 'lucide-react'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { ApiError } from '@/services/http'

interface PrintConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onReprint: () => void
  onConfirm: () => void
  saving: boolean
  error: unknown
}

/** Asked after the browser print dialog closes: we can't detect a successful print ourselves. */
export function PrintConfirmDialog({ open, onOpenChange, onReprint, onConfirm, saving, error }: PrintConfirmDialogProps) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Confirmation"
      footer={
        <div className="grid grid-cols-2 gap-4 px-3">
          <button
            type="button"
            onClick={onReprint}
            disabled={saving}
            className="h-11 rounded bg-border text-sm font-medium tracking-wide text-text-muted uppercase shadow-sm transition-colors duration-150 active:bg-text-faint/40 disabled:opacity-50 lg:h-9 lg:hover:bg-text-faint/30"
          >
            Re-print
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className="flex h-11 items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:opacity-60 lg:h-9 lg:hover:bg-accent-hover"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : null}
            Looks good!
          </button>
        </div>
      }
    >
      <div className="px-6 pt-10 pb-12 text-center">
        <p className="text-base font-semibold text-text">Was the print successful?</p>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-6 text-text-muted">
          We'll help you keep track of orders you've printed &amp; alert you about upcoming orders you haven't yet printed
        </p>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error instanceof ApiError ? error.message : "Couldn't save the print. Please try again."}
          </p>
        ) : null}
      </div>
    </ResponsiveDialog>
  )
}
