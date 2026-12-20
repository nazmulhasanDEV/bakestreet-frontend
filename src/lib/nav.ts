import {
  BadgeAlert,
  Banknote,
  ChartColumn,
  ChevronRight,
  CircleQuestionMark,
  ClipboardList,
  IdCard,
  Images,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Users,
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
        { label: 'Calendar', icon: ChevronRight, to: '/planner/calendar' },
        { label: 'Fulfillment', icon: ChevronRight, to: '/planner/fulfillment' },
        { label: 'Production', icon: ChevronRight, to: '/planner/production' },
      ],
    },
    {
      label: 'Reports',
      icon: ChartColumn,
      expandable: true,
      children: [
        { label: 'End of Day', icon: ChevronRight, to: '/reports/end-of-day' },
        {
          label: 'Payments',
          icon: ChevronRight,
          expandable: true,
          children: [
            { label: 'Cash Drawer Activity', icon: ChevronRight, to: '/reports/cash-drawer-activity' },
            { label: 'Payouts', icon: ChevronRight, to: '/reports/payouts' },
            { label: 'Refunds', icon: ChevronRight, to: '/reports/refunds' },
            { label: 'Tips', icon: ChevronRight },
            { label: 'Transactions', icon: ChevronRight, to: '/reports/transactions' },
          ],
        },
        {
          label: 'Sales',
          icon: ChevronRight,
          expandable: true,
          children: [
            { label: 'Item Sales', icon: ChevronRight, to: '/reports/item-sales' },
            { label: 'Revenue Recognition', icon: ChevronRight, to: '/reports/revenue-recognition' },
            { label: 'Sales Activity', icon: ChevronRight },
            { label: 'Sales Tax', icon: ChevronRight, to: '/reports/sales-tax' },
            { label: 'Sales Summary', icon: ChevronRight, to: '/reports/sales-summary' },
          ],
        },
      ],
    },
    {
      label: 'Settings',
      icon: Settings,
      expandable: true,
      children: [
        { label: 'Staff', icon: Users, to: '/settings/staff' },
        { label: 'Stores', icon: Store },
        { label: 'Gallery', icon: Images },
        { label: 'Plan', icon: IdCard },
      ],
    },
    { label: 'Reviews', icon: Star },
  ],
  [
    { label: 'Release Notes', icon: BadgeAlert },
    { label: 'Help', icon: CircleQuestionMark },
  ],
]

export const APP_NAME = 'BakeStreet'
export const APP_VERSION = '4.6.9'
