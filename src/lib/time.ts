import { useEffect, useState } from 'react'

const clockFormatter = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' })
const dayFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** "02:19 PM" */
export function formatClock(iso: string): string {
  return clockFormatter.format(atBakery(iso))
}

/** "Just now", "27 mins ago", "3 hours ago", "Sep 24" */
export function formatRelative(iso: string, now: number): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'min' : 'mins'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  return dayFormatter.format(atBakery(iso))
}

/** Current time, re-read every `intervalMs` so relative labels stay fresh. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

/** Local calendar day as YYYY-MM-DD (not UTC). */
export function dayKeyOf(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A real YYYY-MM-DD from the address, or null ("2026-02-31" isn't one). */
export function validDay(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00`)
  return !Number.isNaN(date.getTime()) && dayKeyOf(date) === value ? value : null
}

/** The demo orders of the mock API are dated on the viewer's own clock; the real bakery's are on its own. */
const demoOrders = import.meta.env.VITE_USE_MOCKS === 'true' && !(import.meta.env.VITE_REAL_API ?? '').split(',').some((a: string) => a.trim() === 'orders')
/** The bakery's own time zone: "today", pickup times and reports follow it, wherever the viewer is. */
export const BAKERY_TIME_ZONE = demoOrders ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'America/New_York'
const bakeryDayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: BAKERY_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

/** The bakery's calendar day of a moment (now by default), YYYY-MM-DD. */
export function bakeryDay(at: string | Date = new Date()): string {
  return bakeryDayFormatter.format(new Date(at))
}

const bakeryClockFormatter = new Intl.DateTimeFormat('en-US', { timeZone: BAKERY_TIME_ZONE, hour: 'numeric', minute: '2-digit' })

/** "9:42 AM" on the bakery's clock, so a time always belongs to the day it's listed under. */
export function bakeryClock(iso: string): string {
  return bakeryClockFormatter.format(new Date(iso))
}

const bakeryMinuteFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: BAKERY_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** A moment on the bakery's clock as YYYY-MM-DDTHH:mm (now by default): sorts, and fits a date-and-time box. */
export function bakeryMinute(at: string | Date = new Date()): string {
  return `${bakeryDay(at)}T${bakeryMinuteFormatter.format(new Date(at))}`
}

/**
 * A moment (now by default) as a Date that *reads* the bakery's clock: getHours(), getDate() and formatters without a
 * time zone give the bakery's hour and day. Only for showing; never send it or compare it with a real moment.
 */
export function atBakery(at: string | Date = new Date()): Date {
  return new Date(bakeryMinute(at))
}

/** A real YYYY-MM-DDTHH:mm, or null. */
export function validMinute(value: string | null): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(value ?? '')
  return match && validDay(match[1]!) ? value : null
}

/** The day so many days later (or earlier, when negative), YYYY-MM-DD. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00`)
  date.setDate(date.getDate() + days)
  return dayKeyOf(date)
}
