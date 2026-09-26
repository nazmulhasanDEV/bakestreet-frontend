/** Lets any screen (even ones covering the app shell) open the BakeStreet support chat. */
const EVENT = 'bakestreet:open-support-chat'

export function openSupportChat(): void {
  window.dispatchEvent(new Event(EVENT))
}

export function onOpenSupportChat(handler: () => void): () => void {
  window.addEventListener(EVENT, handler)
  return () => window.removeEventListener(EVENT, handler)
}
