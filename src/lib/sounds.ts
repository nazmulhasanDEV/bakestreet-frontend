// Short UI sounds synthesized with Web Audio, so there are no audio files to ship.

let context: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  context ??= new AudioContext()
  // Browsers suspend audio until a user gesture; resume() is a no-op once allowed.
  if (context.state === 'suspended') void context.resume()
  return context
}

function tone(ctx: AudioContext, frequency: number, startAt: number, duration: number, volume: number) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(0, startAt)
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start(startAt)
  osc.stop(startAt + duration + 0.02)
}

/** Soft single "pop" when the user sends a message. */
export function playSendSound(): void {
  const ctx = getContext()
  if (!ctx) return
  tone(ctx, 660, ctx.currentTime, 0.12, 0.08)
}

/** Two-note chime when a support reply arrives. */
export function playReceiveSound(): void {
  const ctx = getContext()
  if (!ctx) return
  const t = ctx.currentTime
  tone(ctx, 784, t, 0.18, 0.1)
  tone(ctx, 1046, t + 0.12, 0.28, 0.1)
}
