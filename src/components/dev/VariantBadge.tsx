import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DEV_SETTINGS_EVENT, getDevSettings } from '@/mocks/devSettings'
import { itemVariant, VARIANT_SUMMARY, type ItemVariant } from '@/lib/itemVariants'
import { devService } from '@/services/devService'
import { cn } from '@/lib/cn'
import type { CatalogItem } from '@/types/catalog'

function useShowVariants() {
  const [show, setShow] = useState(() => getDevSettings().showVariants)
  useEffect(() => {
    const sync = () => setShow(getDevSettings().showVariants)
    window.addEventListener(DEV_SETTINGS_EVENT, sync)
    return () => window.removeEventListener(DEV_SETTINGS_EVENT, sync)
  }, [])
  return show
}

/**
 * Development only: "Variant n" on catalog items, so each kind of item screen can be built on the backend
 * one at a time (see docs/catalog-item-variants.md). Toggle it in the dev panel; never shown in production.
 */
export function VariantBadge({ item, className }: { item: Pick<CatalogItem, 'optionGroups' | 'noteFields' | 'photoField'>; className?: string }) {
  const show = useShowVariants()
  if (!import.meta.env.DEV || !show) return null
  return <Pill variant={itemVariant(item)} className={className} />
}

function Pill({ variant, className }: { variant: ItemVariant; className?: string }) {
  return (
    <span
      title={`Page variant ${variant}: ${VARIANT_SUMMARY[variant]}`}
      className={cn('inline-flex shrink-0 items-center rounded-sm bg-info px-1.5 py-0.5 text-[10px] leading-3 font-semibold tracking-wide text-white uppercase tabular', className)}
    >
      <span aria-hidden>V{variant}</span>
      <span className="sr-only">Page variant {variant}</span>
    </span>
  )
}

/** Development only: every variant found among a category's items, e.g. "V2 V6". */
export function CategoryVariantBadges({ categoryId, className }: { categoryId: string; className?: string }) {
  const show = useShowVariants() && import.meta.env.DEV
  // Served by the mock API only; against a real backend this quietly shows nothing.
  const { data } = useQuery({ queryKey: ['dev', 'catalog-variants'], queryFn: devService.catalogVariants, enabled: show, staleTime: Infinity, retry: false })
  const variants = data?.categories[categoryId]
  if (!show || !variants?.length) return null
  return (
    <span data-variant-badges className={cn('flex flex-wrap gap-1', className)}>
      {variants.map((v) => (
        <Pill key={v} variant={v} />
      ))}
    </span>
  )
}
