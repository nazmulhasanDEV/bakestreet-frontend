import { useEffect, useState } from 'react'

const clockFormatter = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' })
const dayFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** "02:19 PM" */
export function formatClock(iso: string): string {
  return clockFormatter.format(new Date(iso))
}

/** "Just now", "27 mins ago", "3 hours ago", "Sep 24" */
export function formatRelative(iso: string, now: number): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'min' : 'mins'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  return dayFormatter.format(new Date(iso))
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
