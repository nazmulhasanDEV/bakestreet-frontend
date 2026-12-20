import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AddIcon, BlockIcon, EventBusyIcon, EventIcon, InfoIcon, RestaurantIcon, ScheduleIcon } from '@/customer/components/ui/MuiIcons'
import { formatPrice, itemLines, leadTimeLabel } from '@/customer/lib/shop'
import type { ShopItem } from '@/customer/types/storefront'

interface ItemCardProps {
  item: ShopItem
  today: string
  /** Search results also show the item's categories. */
  showCategories?: boolean
  /** Can't be had on the picked day: pink card, grey photo, ⊘ instead of +, not a link, one line of description. */
  unavailable?: boolean
}

/**
 * One item in the shop, as on the site: name, notice needed, dates, weekdays, closed days, dietary options, a short
 * description and the price, with the photo on the right.
 */
export function ItemCard({ item, today, showCategories = false, unavailable = false }: ItemCardProps) {
  const lines = itemLines(item, today)
  const body = (
    <div className={`flex items-center justify-between rounded-[6px] border ${unavailable ? 'border-[#ffcdd2] bg-[#fff5f5]' : 'border-[#eee] bg-[#fefefe]'}`}>
      <div className="flex min-h-0 flex-1 flex-col justify-between p-2 pt-3 pl-3 text-left">
        <div className="min-h-0 flex-auto">
          {showCategories && item.categoryNames.length ? (
            <ul className="mb-1 flex flex-wrap gap-1" aria-label="Categories">
              {item.categoryNames.map((c) => (
                <li key={c} className="flex h-6 items-center rounded-full bg-black/8 px-2 text-[13px] text-ink">
                  {c}
                </li>
              ))}
            </ul>
          ) : null}
          <h3 className="mb-[5px] text-base leading-[1.167] font-semibold tracking-normal text-ink">{item.name}</h3>
          <div>
            {item.leadTimeHours > 0 ? <Line icon={<ScheduleIcon className={ICON} />}>Pre-order ({leadTimeLabel(item.leadTimeHours)})</Line> : null}
            {lines.dateRange ? <Line icon={<InfoIcon className={ICON} />}>{lines.dateRange}</Line> : null}
            {lines.daysOfWeek ? <Line icon={<EventIcon className={ICON} />}>{lines.daysOfWeek}</Line> : null}
            {lines.unavailableDates ? <Line icon={<EventBusyIcon className={ICON} />}>{lines.unavailableDates}</Line> : null}
            {lines.dietary ? <Line icon={<RestaurantIcon className={ICON} />}>{lines.dietary}</Line> : null}
            {item.description ? <p className={`${unavailable ? 'line-clamp-1' : 'line-clamp-2'} text-xs leading-[1.66] tracking-[0.03333em] text-muted`}>{item.description}</p> : null}
          </div>
        </div>
        <p className="mt-[5px] text-sm leading-[1.43] font-semibold tracking-[0.01071em] text-ink">{formatPrice(item.price)}</p>
      </div>
      <div className="relative flex min-h-[150px] max-w-[150px] min-w-[150px] items-stretch self-stretch">
        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} loading="lazy" className={`absolute inset-0 size-full rounded-r-[6px] object-cover ${unavailable ? 'grayscale' : ''}`} /> : <span className="absolute inset-0 rounded-r-[6px] bg-[#ccc]" />}
        <span className="absolute right-1 bottom-1 flex size-8 items-center justify-center rounded-full bg-[#ddd] text-[#333]" aria-hidden>
          {unavailable ? <BlockIcon className="size-5 text-[#c0392b]" /> : <AddIcon className="size-5" />}
        </span>
      </div>
    </div>
  )
  if (unavailable) return <div>{body}</div>
  return (
    <Link to={item.path} aria-label={item.name} className="block text-inherit">
      {body}
    </Link>
  )
}

const ICON = 'mr-[3px] size-[1.1em] shrink-0 text-[#555]'

/** One info line: small icon, 0.9em grey text. */
function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="my-1">
      <p className="flex items-center text-[0.9em] leading-[1.5] tracking-[0.00938em] text-[#555]">
        {icon}
        {children}
      </p>
    </div>
  )
}
