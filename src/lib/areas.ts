/** Where the staff admin lives; every other address is the customer website. */
export const ADMIN_BASE = '/admin'

/** The admin's pages from before it moved under /admin, so old bookmarks still open (none is a customer page). */
const OLD_ADMIN_PAGES = /^\/(login|orders|quotes|catalog|create|quick-charge|customers)(\/|$)/

export const oldAdminPath = (pathname: string) => OLD_ADMIN_PAGES.test(pathname)
