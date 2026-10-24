import {
  BadgeAlert,
  Banknote,
  ChartColumn,
  ChevronRight,
  CircleQuestionMark,
  ClipboardList,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Star,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  label: string
  icon: LucideIcon
  /** Route to open. Items without one are listed in the menu only, for now. */
  to?: string
  /** Shows a chevron that opens `children` (empty until those screens are designed). */
  expandable?: boolean
  children?: NavItem[]
}

/** Sidebar groups, in order. A divider separates each group. */
export const navGroups: NavItem[][] = [
  [
    { label: 'Quotes', icon: Banknote, to: '/quotes' },
    { label: 'Orders', icon: ShoppingBag, to: '/orders' },
  ],
  [{ label: 'Catalog', icon: ShoppingCart, to: '/catalog' }],
  [
    {
      label: 'Planner',
      icon: ClipboardList,
      expandable: true,
      children: [
        { label: 'Calendar', icon: ChevronRight },
        { label: 'Fulfillment', icon: ChevronRight },
        { label: 'Production', icon: ChevronRight },
      ],
    },
    {
      label: 'Reports',
      icon: ChartColumn,
      expandable: true,
      children: [
        { label: 'End of Day', icon: ChevronRight },
        { label: 'Payments', icon: ChevronRight, expandable: true },
        { label: 'Sales', icon: ChevronRight, expandable: true },
      ],
    },
    { label: 'Settings', icon: Settings, expandable: true },
    { label: 'Reviews', icon: Star },
  ],
  [
    { label: 'Release Notes', icon: BadgeAlert },
    { label: 'Help', icon: CircleQuestionMark },
  ],
]

export const APP_NAME = 'BakeStreet'
export const APP_VERSION = '4.6.9'
