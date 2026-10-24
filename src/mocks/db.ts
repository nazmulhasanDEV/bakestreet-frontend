import { seededTakenBy } from '@/mocks/data/orders'
import { createSeed, DB_VERSION, type MockDb } from '@/mocks/data/seed'

const STORAGE_KEY = 'bakestreet.mockDb'

export class StorageFullError extends Error {}

const DAY_MS = 86_400_000
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/
/** Times that record something already done; after moving forward they can't land in the future. */
const PAST_KEYS = new Set(['canceledAt', 'sentAt', 'requestedAt', 'createdAt', 'updatedAt', 'paidAt', 'lastPrintedAt', 'canceledAt', 'at', 'lastReadAt'])

const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Every timestamp in the value, moved by `days` (the clock time stays the same). */
function shiftDates(value: unknown, days: number, now: number, key = ''): unknown {
  if (typeof value === 'string' && ISO_TIME.test(value)) {
    const moved = new Date(value).getTime() + days * DAY_MS
    // Done "later today" by the old calendar: make it a few minutes ago instead.
    return new Date(PAST_KEYS.has(key) && moved > now ? now - 5 * 60_000 : moved).toISOString()
  }
  if (Array.isArray(value)) return value.map((v) => shiftDates(v, days, now))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftDates(v, days, now, k)]))
  return value
}

/**
 * The demo is seeded around "today". On a later day, move the orders, their history, chats and notifications
 * forward by the days that passed, so Recent / Upcoming always look like a live bakery.
 */
function keepCurrent(data: MockDb, now = new Date()): MockDb {
  const today = localDay(now)
  const datedOn = data.datedOn ?? today
  if (datedOn === today) return { ...data, datedOn: today }
  const days = Math.round((new Date(`${today}T12:00`).getTime() - new Date(`${datedOn}T12:00`).getTime()) / DAY_MS)
  const t = now.getTime()
  return {
    ...data,
    orders: shiftDates(data.orders, days, t) as MockDb['orders'],
    orderEvents: shiftDates(data.orderEvents, days, t) as MockDb['orderEvents'],
    orderMessages: shiftDates(data.orderMessages, days, t) as MockDb['orderMessages'],
    notifications: shiftDates(data.notifications, days, t) as MockDb['notifications'],
    support: shiftDates(data.support, days, t) as MockDb['support'],
    quotes: shiftDates(data.quotes, days, t) as MockDb['quotes'],
    quoteMessages: shiftDates(data.quoteMessages, days, t) as MockDb['quoteMessages'],
    datedOn: today,
  }
}

/** Payments saved before "taken by" existed: fill it in (customer online, counter staff otherwise). */
function fillTakenBy(data: MockDb): MockDb {
  for (const order of data.orders) {
    for (const p of order.payments) p.takenBy ??= order.channel === 'in_store' && order.station === 'virtual' ? data.user.name : seededTakenBy(order)
  }
  return data
}

/** A new demo database, dated today. */
const freshSeed = (): MockDb => ({ ...createSeed(), datedOn: localDay(new Date()) })

function load(): MockDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MockDb
      if (parsed.version === DB_VERSION) return keepCurrent(fillTakenBy(parsed))
      // A newer seed: start fresh, but keep what was added to the catalog and photo library.
      return { ...freshSeed(), photoUploads: parsed.photoUploads ?? [], catalogCreated: parsed.catalogCreated ?? [], catalogEdited: parsed.catalogEdited ?? {} }
    }
  } catch {
    // Corrupt or unavailable storage: fall through to a fresh seed.
  }
  return freshSeed()
}

let db = load()
// Persist right away so a fresh seed's "N hours ago" timestamps (and any moved dates) stay put across reloads.
try {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
} catch {
  // Storage unavailable (private mode): the demo still works for this session.
}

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
  db = freshSeed()
  save()
}
