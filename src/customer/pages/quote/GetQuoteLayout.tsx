import { usePageTitle } from '@/customer/lib/usePageTitle'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ProgressBar } from '@/customer/components/quote/ProgressBar'
import { EMPTY_DRAFT, missingEarlierSteps, QuoteFlowContext, stepOf, type QuoteDraft } from '@/customer/components/quote/quoteFlow'

/**
 * Get Quote: "Get Quote | STEP", the progress bar, then the step (design → customize → event → contact).
 * The answers are kept here while the customer moves between steps.
 */
export function GetQuoteLayout() {
  usePageTitle()
  const { pathname } = useLocation()
  const top = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<QuoteDraft>(EMPTY_DRAFT)
  const update = useCallback((patch: Partial<QuoteDraft>) => setDraft((d) => ({ ...d, ...patch })), [])
  const flow = useMemo(() => ({ draft, update }), [draft, update])
  const where = stepOf(pathname)
  const restart = !where || missingEarlierSteps(pathname, draft)

  // Each step starts with "Get Quote" at the top of the screen, as on the site (after the layout's own scroll).
  useEffect(() => {
    const id = window.setTimeout(() => top.current?.scrollIntoView(), 0)
    return () => window.clearTimeout(id)
  }, [pathname])

  if (restart) return <Navigate to="/get-quote" replace />
  return (
    <QuoteFlowContext.Provider value={flow}>
      <div ref={top} className="mx-auto my-14 max-w-[1200px] px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <h1 className="mb-[11px] text-[32px] leading-[1.167] font-bold tracking-[-0.5px] text-ink">Get Quote</h1>
          <p className="text-base tracking-[0.15px] text-muted uppercase">| {where.step}</p>
        </div>
        <ProgressBar value={where.progress} />
        {/* The design steps leave 160px below them, as on the site. */}
        <div className={where.step === 'design' ? 'pb-40' : undefined}>
          <Outlet />
        </div>
      </div>
    </QuoteFlowContext.Provider>
  )
}
