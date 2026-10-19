import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { branchSchema, type Branch } from '@/api/contract'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'

export function useBranches() {
  // Access token không nằm trong store nữa — có session nghĩa là đã đăng nhập xong.
  const hasSession = useAuthStore((s) => s.auth.session !== null)

  return useQuery<Branch[]>({
    queryKey: ['branches'],
    enabled: hasSession,
    queryFn: async () => {
      const { data } = await api.get('/branches')
      return z.array(branchSchema).parse(data)
    },
  })
}
