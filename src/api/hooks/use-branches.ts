import { useMemo } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bePageSchema, branchSchema, type BePage, type Branch, type BranchListQuery,
  type CreateBranchInput, type UpdateBranchInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { handledByCaller } from './use-rbac-invalidate'

const pageSchema = bePageSchema(branchSchema)

const fetchBranchPage = async (params: Record<string, unknown>): Promise<BePage<Branch>> =>
  pageSchema.parse((await api.get('/branch', { params })).data)

/**
 * Mọi chi nhánh người gọi được thấy (BE đã lọc theo phạm vi), đủ mọi trạng thái — nơi dùng tự lọc
 * (ô chọn chi nhánh chỉ lấy ACTIVE; form người dùng giữ cả chi nhánh đang gán dù đã ngừng).
 * Tối đa 100: đủ cho một chuỗi nhà thuốc, không cần combobox phân trang.
 */
export function useBranches() {
  // Access token không nằm trong store nữa — có session nghĩa là đã đăng nhập xong.
  const hasSession = useAuthStore((s) => s.auth.session !== null)

  return useQuery<Branch[]>({
    queryKey: ['branches'],
    enabled: hasSession,
    queryFn: async () => (await fetchBranchPage({ limit: 100 })).hits,
  })
}

/**
 * Chi nhánh chọn làm việc được (sidebar và màn bán). Toàn chuỗi: chỉ ACTIVE — chi nhánh đã ngừng không còn kho
 * để bán. Phạm vi chi nhánh: BE chỉ trả đúng chi nhánh của mình → giữ cả khi đã ngừng để app vẫn có chi nhánh
 * làm việc.
 */
export function useWorkingBranches() {
  const query = useBranches()
  const chainWide = useAuthStore((s) => s.auth.session?.branchScope === 'ALL')
  const branches = useMemo(
    () => (query.data ?? []).filter((b) => !chainWide || b.status === 'ACTIVE'),
    [query.data, chainWide]
  )
  return { ...query, branches }
}

/** Bảng Chi nhánh: phân trang/lọc phía server. */
export function useBranchesPage(query: BranchListQuery) {
  const hasSession = useAuthStore((s) => s.auth.session !== null)
  return useQuery({
    queryKey: ['branches', 'page', query],
    enabled: hasSession,
    placeholderData: keepPreviousData,
    queryFn: () => fetchBranchPage(query),
  })
}

/** Sau mọi mutation: ô chọn chi nhánh + bảng (cùng gốc `['branches']`) và bảng user (hiện tên chi nhánh). */
function useBranchInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['branches'] }),
      qc.invalidateQueries({ queryKey: ['users'] }),
    ])
}

export function useCreateBranch() {
  const invalidate = useBranchInvalidate()
  return useMutation({
    mutationFn: async (input: CreateBranchInput) => branchSchema.parse((await api.post('/branch', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Sửa thông tin; ngừng/kích hoạt cũng đi đường này với `{ status }`. */
export function useUpdateBranch() {
  const invalidate = useBranchInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateBranchInput }) =>
      branchSchema.parse((await api.patch(`/branch/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteBranch() {
  const invalidate = useBranchInvalidate()
  return useMutation({
    // `reason` tuỳ chọn (≤500), gửi qua `?reason=` (audit v2.1).
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      await api.delete(`/branch/${id}`, { params: reason?.trim() ? { reason: reason.trim() } : undefined })
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
