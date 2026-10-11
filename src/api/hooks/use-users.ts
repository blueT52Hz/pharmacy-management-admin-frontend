import { useMutation, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  userSchema, type CreateUserInput, type UpdateUserInput, type User,
} from '@/api/contract'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { handledByCaller, useRbacInvalidate } from './use-rbac-invalidate'

/**
 * Có `user:view`: danh sách trong phạm vi chi nhánh. Không có: chỉ chính mình
 * (server quyết định, không phải client) — vẫn đủ để tra tên theo id.
 */
export function useUsers() {
  const accessToken = useAuthStore((s) => s.auth.accessToken)

  return useQuery<User[]>({
    queryKey: ['users'],
    enabled: Boolean(accessToken),
    queryFn: async () => z.array(userSchema).parse((await api.get('/users')).data),
  })
}

export function useCreateUser() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async (input: CreateUserInput) =>
      userSchema.parse((await api.post('/users', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateUser() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateUserInput }) =>
      userSchema.parse((await api.put(`/users/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useSetUserStatus() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      userSchema.parse((await api.patch(`/users/${id}/status`, { isActive })).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteUser() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
