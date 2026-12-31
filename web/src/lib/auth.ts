import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from './api.ts'
import { queryKeys } from './queryKeys.ts'
import type { Me } from '../types.ts'

export function isVerifiedAppUser(me: Me | null | undefined): boolean {
  if (!me) return false
  if (!me.emailVerified) return false
  return me.studentVerified || me.role === 'moderator' || me.role === 'admin'
}

export function getGateRouteForUser(me: Me): string {
  if (!me.emailVerified) return '/verify-email'
  if (!me.studentVerified && me.role === 'user') return '/verify-student'
  return '/home'
}

export function useMe() {
  return useQuery<Me | null, ApiError>({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        return await api.getMe()
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null
        }
        throw err
      }
    },
    retry: false,
    staleTime: 60_000,
  })
}
