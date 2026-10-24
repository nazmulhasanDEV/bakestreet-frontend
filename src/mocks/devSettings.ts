export interface DevSettings {
  slowNetwork: boolean
  serverError: boolean
  emptyData: boolean
  /** Badge each catalog item with its page variant (docs/catalog-item-variants.md). Frontend-only. */
  showVariants: boolean
}

const STORAGE_KEY = 'bakestreet.devSettings'
const defaults: DevSettings = { slowNetwork: false, serverError: false, emptyData: false, showVariants: true }

/** Fired on window when the dev panel changes a setting. */
export const DEV_SETTINGS_EVENT = 'bakestreet:dev-settings'

export function getDevSettings(): DevSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<DevSettings>) } : defaults
  } catch {
    return defaults
  }
}

export function setDevSettings(next: DevSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Settings just won't persist across reloads.
  }
  window.dispatchEvent(new Event(DEV_SETTINGS_EVENT))
}
