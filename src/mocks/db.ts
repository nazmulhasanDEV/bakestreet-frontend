import { createSeed, DB_VERSION, type MockDb } from '@/mocks/data/seed'

const STORAGE_KEY = 'bakestreet.mockDb'

export class StorageFullError extends Error {}

function load(): MockDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MockDb
      if (parsed.version === DB_VERSION) return parsed
    }
  } catch {
    // Corrupt or unavailable storage: fall through to a fresh seed.
  }
  return createSeed()
}

let db = load()

/** The mock database. Mutate it, then call save(). */
export function getDb(): MockDb {
  return db
}

export function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    throw new StorageFullError()
  }
}

export function resetDb(): void {
  db = createSeed()
  save()
}
