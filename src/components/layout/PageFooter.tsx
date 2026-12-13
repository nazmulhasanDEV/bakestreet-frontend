import { Tip } from '@/components/ui/DetailSection'
import { APP_NAME } from '@/lib/nav'

/** Terms, privacy and copyright at the end of a page. Needs a Tooltip.Provider around it. */
export function PageFooter() {
  return (
    <footer className="mt-24 pb-4 text-center">
      <p className="flex justify-center gap-4 text-sm text-text">
        <Tip label="Coming soon">
          <button type="button" aria-disabled="true" className="min-h-11 aria-disabled:cursor-default lg:min-h-0 lg:hover:underline">
            Terms of Use
          </button>
        </Tip>
        <Tip label="Coming soon">
          <button type="button" aria-disabled="true" className="min-h-11 aria-disabled:cursor-default lg:min-h-0 lg:hover:underline">
            Privacy Policy
          </button>
        </Tip>
      </p>
      <p className="mt-1 text-[11px] text-text-muted">
        © Copyright {new Date().getFullYear()} {APP_NAME} Inc.
      </p>
    </footer>
  )
}
