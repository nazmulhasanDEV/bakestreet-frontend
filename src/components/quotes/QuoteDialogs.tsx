import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { cn } from '@/lib/cn'

const primaryButton =
  'flex h-11 w-full items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 enabled:active:bg-accent-hover disabled:opacity-60 lg:h-10 lg:enabled:hover:bg-accent-hover'

/** Share Link: the quote's page on the bakery's website, with a copy button. */
export function ShareLinkDialog({ url, open, onOpenChange }: { url: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state !== 'copied') return
    const id = window.setTimeout(() => setState('idle'), 2000)
    return () => window.clearTimeout(id)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setState('idle')
        onOpenChange(o)
      }}
      title="Share Link"
      className="md:max-w-[660px]"
      footer={
        <button type="button" onClick={copy} className={primaryButton}>
          {state === 'copied' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
          {state === 'copied' ? 'Link copied' : 'Copy link'}
        </button>
      }
    >
      <div className="space-y-4 px-6 py-6">
        <p className="text-base text-text-muted">Click the button below to copy the link (url) to the quote on your website</p>
        {/* Selectable, so it can be copied by hand if the clipboard isn't available. */}
        <p className="rounded bg-bg px-4 py-6 text-base break-all text-text select-all">{url}</p>
        <p role="status" aria-live="polite" className={cn('text-sm', state === 'failed' ? 'text-danger' : 'sr-only')}>
          {state === 'failed' ? "Couldn't copy automatically. Select the link above and copy it." : state === 'copied' ? 'Link copied to the clipboard.' : ''}
        </p>
      </div>
    </ResponsiveDialog>
  )
}
