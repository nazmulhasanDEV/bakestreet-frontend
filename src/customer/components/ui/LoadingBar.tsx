/** The site's loading state: a thin red bar sliding across the top. */
export function LoadingBar({ label }: { label: string }) {
  return (
    <div role="progressbar" aria-label={label} className="h-1 overflow-hidden bg-[#daa2a9]">
      <div className="h-full w-2/5 animate-[indeterminate_1.4s_ease-in-out_infinite] bg-brand" />
    </div>
  )
}
