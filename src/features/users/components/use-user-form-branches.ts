import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useBranches } from '@/api/hooks/use-branches'
import { useAuthStore } from '@/stores/auth-store'

export type BranchOption = { id: string; name: string }

const beBranchPageSchema = z.object({
  hits: z.array(z.object({ id: z.string(), name: z.string() })),
})

/**
 * TODO(phase-2): bỏ khi domain branch lên BE, quay về `useBranches`.
 * Chi nhánh cho form người dùng. Domain `user` thật thì id phải là UUID của BE, trong khi domain
 * `branch` có thể còn mock (id b1..) → lấy thẳng `/branch` của BE. Mock thì dùng `useBranches`.
 */
export function useUserFormBranches(): BranchOption[] {
  const real = isRealDomain('user')
  const hasSession = useAuthStore((s) => s.auth.session !== null)
  const session = useAuthStore((s) => s.auth.session)
  const mock = useBranches()
  const be = useQuery<BranchOption[]>({
    queryKey: ['branches', 'be-options'],
    enabled: real && hasSession,
    queryFn: async () =>
      beBranchPageSchema.parse((await api.get('/branch', { params: { limit: 100 } })).data).hits,
  })
  const all = (real ? be.data : mock.data) ?? []
  // Người gọi phạm vi BRANCH chỉ thao tác được trong chi nhánh mình (chọn nơi khác sẽ bị BE từ chối).
  if (session?.branchScope === 'BRANCH') {
    return all.filter((b) => session.user.branchIds.includes(b.id))
  }
  return all
}
