/** The red square choice (SEARCH, UPLOAD, BIRTHDAY, TEEN, …): the site's white icon on a text line, small spaced caps under it. */
export function QuoteTile({ title, icon, onClick, disabled }: { title: string; icon: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`select ${title}`}
      className="m-[5px] inline-block min-w-[130px] rounded-[4px] bg-brand px-4 pt-6 pb-4 align-top text-white shadow-[0_2px_1px_-1px_rgb(0_0_0/0.2),0_1px_1px_0_rgb(0_0_0/0.14),0_1px_3px_0_rgb(0_0_0/0.12)] transition-colors duration-150 hover:enabled:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-70"
    >
      {/* 60px tall at the icon's own width (the cloud is wider), drawn white, sitting on a 24px text line. */}
      <span className="block text-base leading-6">
        <img src={`/images/quote/${icon}`} alt="" className="inline-block h-[60px] w-auto align-baseline brightness-0 invert" />
      </span>
      <span className="block text-xs leading-6 tracking-[1px] uppercase">{title}</span>
    </button>
  )
}
