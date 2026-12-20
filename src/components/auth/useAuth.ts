import { useMutation, useQueryClient } from '@tanstack/react-query'
import { userService } from '@/services/userService'
import type { CurrentUser, LoginRequest } from '@/types/api'

export const ME_KEY = ['me'] as const

/** Log in: the API sets the session cookie; the user becomes the cached "me". */
export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: ['login'],
    mutationFn: (input: LoginRequest) => userService.login(input),
    onSuccess: (user: CurrentUser) => {
      // Start clean: nothing cached from a previous login (another bakery's data) survives.
      queryClient.clear()
      queryClient.setQueryData(ME_KEY, user)
    },
  })
}

/** Log out: end the session on the server, then forget everything cached. */
export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => userService.logout(),
    onSettled: () => queryClient.clear(),
  })
}
