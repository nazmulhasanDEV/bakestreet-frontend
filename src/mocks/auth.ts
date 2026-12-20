/**
 * The mock backend's login (when the `auth` area isn't on FastAPI). Same messages as the real API.
 * Demo login, shown in the dev panel: MOCK_LOGIN.
 */

export const MOCK_LOGIN = { email: 'owner@bakestreet.test', password: 'bakestreet-demo' } as const

const SESSION_KEY = 'bakestreet.mockSession'

export function isMockSignedIn(): boolean {
  try {
    return localStorage.getItem(SESSION_KEY) === 'signed-in'
  } catch {
    return false
  }
}

export function setMockSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(SESSION_KEY, 'signed-in')
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Storage unavailable: the mock session lasts until reload.
  }
}
