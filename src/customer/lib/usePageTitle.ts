import { useEffect } from 'react'

const SITE = 'The Bakery House'

/** The browser tab's title, as on the site: "Gallery | The Bakery House", or just "The Bakery House". */
export function usePageTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}` : SITE
  }, [title])
}
