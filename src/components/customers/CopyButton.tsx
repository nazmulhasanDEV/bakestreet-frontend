import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { cn } from '@/lib/cn'

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const id = window.setTimeout(() => setStatus('idle'), 2000)
    return () => window.clearTimeout(id)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  const tip = status === 'copied' ? 'Copied!' : status === 'failed' ? "Couldn't copy" : `Copy ${label}`
  return (
    <>
      <Tip label={tip}>
        <button type="button" onClick={copy} aria-label={`Copy ${label}`} className={cn(iconButton, status === 'copied' && 'text-success')}>
          {status === 'copied' ? <Check size={16} /> : <Copy size={15} />}
        </button>
      </Tip>
      <span className="sr-only" role="status">
        {status === 'copied' ? `${label} copied` : status === 'failed' ? `Couldn't copy ${label}` : ''}
      </span>
    </>
  )
}
