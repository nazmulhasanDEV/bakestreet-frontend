import { useQuery } from '@tanstack/react-query'
import { storefrontService } from '@/customer/services/storefrontService'

/** The Home page's content; the footer reads its store list from it too. */
export const useHome = () => useQuery({ queryKey: ['storefront', 'home'], queryFn: storefrontService.home, staleTime: 5 * 60_000 })
