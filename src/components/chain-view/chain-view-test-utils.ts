import type { Session } from '@/api/contract'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore } from '@/stores/branch-store'

/** Phiên giả cho test Toàn chuỗi. */
export function fakeSession(id: string, branchScope: Session['branchScope']): Session {
  return {
    user: { id, username: id, fullName: id, email: `${id}@x.vn`, roleIds: [], branchIds: ['b1'], isActive: true },
    roles: [], permissions: [], isSuperAdmin: false, branchScope,
  }
}

/** Đặt phiên + chi nhánh làm việc + cờ Toàn chuỗi. */
export function setScope(opts: { scope: Session['branchScope']; chain: boolean; branch?: string }) {
  useAuthStore.setState((s) => ({ auth: { ...s.auth, session: fakeSession('u1', opts.scope) } }))
  useBranchStore.setState({ selectedBranchId: opts.branch ?? 'b1', viewAll: opts.chain, viewAllUserId: opts.chain ? 'u1' : null })
}

export const BRANCHES = [
  { id: 'b1', code: 'CN001', name: 'Chi nhánh 1', status: 'ACTIVE' },
  { id: 'b2', code: 'CN002', name: 'Chi nhánh 2', status: 'ACTIVE' },
]
