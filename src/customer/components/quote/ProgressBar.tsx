/** The thin red bar under "Get Quote" (pale red track). */
export function ProgressBar({ value }: { value: number }) {
  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="Quote request progress" className="h-1 overflow-hidden bg-[#daa2a9]">
      <div className="h-full bg-brand transition-[width] duration-400 ease-linear" style={{ width: `${value}%` }} />
    </div>
  )
}
