import { Star } from 'lucide-react'

/** ★★★★★ 5.0 */
export function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex min-h-[25px] items-center gap-2" aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
      <span className="flex" aria-hidden>
        {Array.from({ length: 5 }, (_, n) => (
          <Star key={n} size={18} className={n < Math.round(rating) ? 'fill-star text-star' : 'fill-black/15 text-black/15'} strokeWidth={0} />
        ))}
      </span>
      <span className="text-xs leading-6 font-semibold tracking-[0.08333em] text-ink uppercase" aria-hidden>
        {rating.toFixed(1)}
      </span>
    </div>
  )
}
