import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { branchSchema, type Branch } from '@/api/contract'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'

export function useBranches() {
  const accessToken = useAuthStore((s) => s.auth.accessToken)

  return useQuery<Branch[]>({
    queryKey: ['branches'],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const { data } = await api.get('/branches')
      return z.array(branchSchema).parse(data)
    },
  })
}
