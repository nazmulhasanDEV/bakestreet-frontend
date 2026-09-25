export interface DevSettings {
  slowNetwork: boolean
  serverError: boolean
  emptyData: boolean
}

const STORAGE_KEY = 'bakestreet.devSettings'
const defaults: DevSettings = { slowNetwork: false, serverError: false, emptyData: false }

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
}
