import { Fragment, useLayoutEffect, useRef, useState } from 'react'

/** "About Us": photo beside the story (clamped to 15 lines with "Show More.." when it doesn't fit), stacked on phones. */
export function About({ imageUrl, paragraphs }: { imageUrl: string; paragraphs: string[] }) {
  const text = useRef<HTMLDivElement>(null)
  const [clamped, setClamped] = useState(true)
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const el = text.current
    if (!el) return
    const check = () => setCut(el.scrollHeight > el.clientHeight + 1)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  return (
    <section aria-labelledby="about" className="bg-band px-4 py-[120px]">
      <div className="mb-16 text-center">
        <h2 id="about" className="mb-[0.35em] text-[calc(1rem+2.2vw)] leading-[1.2] font-semibold tracking-[-0.00833em] text-ink">
          About Us
        </h2>
      </div>
      <div className="my-4 px-4">
        <div className="grid items-center gap-8 sm:grid-cols-2">
          <div>
            <img src={imageUrl} alt="" width={1200} height={800} loading="lazy" className="inline h-auto w-full rounded-[4px] align-baseline" />
          </div>
          <div>
            <div ref={text} className={clamped ? 'line-clamp-[15]' : undefined}>
              <p className="text-justify text-[17.6px] leading-[1.75] tracking-[0.00938em] text-ink">
                {paragraphs.map((p, i) => (
                  <Fragment key={i}>
                    {i ? (
                      <>
                        <br />
                        <br />
                      </>
                    ) : null}
                    {p}
                  </Fragment>
                ))}
              </p>
            </div>
            {clamped && cut ? (
              <div className="mt-4">
                <button type="button" onClick={() => setClamped(false)} className="h-[36.5px] rounded-[4px] border border-[#818181]/50 px-[15px] text-sm font-medium tracking-[0.02857em] text-[#818181] uppercase transition-colors duration-150 hover:border-[#818181] hover:bg-[#818181]/4">
                  Show More..
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
