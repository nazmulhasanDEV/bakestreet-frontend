/**
 * One frontend, two areas, chosen by the address:
 *   /admin/…          staff (owner, manager, staff), behind the login
 *   everything else   the customer website, open to everyone
 *
 * Each area loads only its own code, styles and mocks, so customers never download the admin. Going from one to the
 * other is a full page load (a plain link), never a router link. What staff may see is enforced by the API's login.
 */
import { ADMIN_BASE, oldAdminPath } from '@/lib/areas'

const { pathname, search, hash } = window.location
const root = document.getElementById('root')!

if (oldAdminPath(pathname)) {
  window.location.replace(`${ADMIN_BASE}${pathname}${search}${hash}`)
} else if (pathname === ADMIN_BASE || pathname.startsWith(`${ADMIN_BASE}/`)) {
  void import('./startAdmin').then((m) => m.startAdmin(root))
} else {
  void import('./customer/startCustomer').then((m) => m.startCustomer(root))
}
