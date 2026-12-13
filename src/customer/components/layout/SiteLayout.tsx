import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { SiteFooter } from '@/customer/components/layout/SiteFooter'
import { SiteHeader } from '@/customer/components/layout/SiteHeader'
import { useHome } from '@/customer/components/home/useHome'

/** Header, the page, and the footer with the stores. Scrolls to the top (or to #anchor) on navigation. */
export function SiteLayout() {
  const { pathname, hash } = useLocation()
  const home = useHome()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
    else window.scrollTo(0, 0)
  }, [pathname, hash, home.isSuccess])
  return (
    <div>
      <SiteHeader />
      {/*
        At least a screen tall, as on the site, so short pages keep the footer below the fold. A plain block (not flex),
        so a page's top margin moves the whole page down exactly as it does there.
      */}
      <main className="min-h-screen">
        <Outlet />
      </main>
      <SiteFooter locations={home.data?.locations ?? []} />
    </div>
  )
}
