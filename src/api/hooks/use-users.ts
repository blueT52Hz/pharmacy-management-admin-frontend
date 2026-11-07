import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  bePageSchema, type BePage, type CreateUserInput, type UpdateUserInput, type User, type UserListQuery,
} from '@/api/contract'
import { beUserSchema, toUser } from '@/api/adapters/be-user-adapter'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { handledByCaller, useRbacInvalidate } from './use-rbac-invalidate'

const pageSchema = bePageSchema(beUserSchema)

async function fetchUsers(params: Record<string, unknown>): Promise<BePage<User>> {
  const page = pageSchema.parse((await api.get('/user', { params })).data)
  return { ...page, hits: page.hits.map(toUser) }
}

/** Bảng Người dùng: phân trang/lọc phía server. CUSTOMER do màn Khách hàng quản lý nên luôn loại. */
export function useUsersPage(query: UserListQuery) {
  const hasSession = useAuthStore((s) => s.auth.session !== null)
  return useQuery({
    queryKey: ['users', query],
    enabled: hasSession,
    placeholderData: keepPreviousData,
    queryFn: () => fetchUsers({ ...query, excludeCustomer: true }),
  })
}

/**
 * Tra tên người dùng theo id (hoá đơn, phiếu chuyển kho…): không phụ thuộc bảng phân trang.
 * Lấy tối đa 100 người đầu; id ngoài danh sách (hoặc ngoài phạm vi xem) để caller rơi về nhãn chung.
 */
export function useUserLookup() {
  const hasSession = useAuthStore((s) => s.auth.session !== null)
  return useQuery<User[]>({
    queryKey: ['users', 'lookup'],
    enabled: hasSession,
    queryFn: async () => (await fetchUsers({ limit: 100, excludeCustomer: true })).hits,
  })
}

export function useCreateUser() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async (input: CreateUserInput) => toUser((await api.post('/user', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateUser() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateUserInput }) =>
      toUser((await api.patch(`/user/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/**
 * Đổi vai trò: endpoint riêng, cần `user:role:update`. Gọi SAU khi PATCH thông tin/chi nhánh.
 * `reason` bắt buộc 1–500 ký tự (audit v2.1) — ghi vào nhật ký.
 */
export function useChangeUserRole() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async ({ id, roleCode, reason }: { id: string; roleCode: string; reason: string }) =>
      (await api.patch(`/permission/users/${id}/role`, { roleCode, reason: reason.trim() })).data,
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Xoá người dùng — BE đăng xuất người đó khỏi mọi thiết bị. `reason` tuỳ chọn (≤500), gửi qua `?reason=`. */
export function useDeleteUser() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      await api.delete(`/user/${id}`, { params: reason?.trim() ? { reason: reason.trim() } : undefined })
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
