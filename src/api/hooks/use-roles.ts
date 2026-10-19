import { useMutation, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  roleSchema, rolePermissionsSchema,
  type CreateRoleInput, type PermissionCode, type Role, type RolePermissions,
} from '@/api/contract'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { handledByCaller, useRbacInvalidate } from './use-rbac-invalidate'

export function useRoles() {
  const hasSession = useAuthStore((s) => s.auth.session !== null)
  return useQuery<Role[]>({
    queryKey: ['roles'],
    enabled: hasSession,
    queryFn: async () => z.array(roleSchema).parse((await api.get('/permission/roles')).data),
  })
}

/** Quyền của một vai trò; `code = null` thì không gọi. */
export function useRolePermissions(code: string | null) {
  return useQuery<RolePermissions>({
    queryKey: ['roles', code, 'permissions'],
    enabled: !!code,
    queryFn: async () =>
      rolePermissionsSchema.parse((await api.get(`/permission/roles/${code}/permissions`)).data),
  })
}

export function useCreateRole() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async (input: CreateRoleInput) =>
      roleSchema.parse((await api.post('/permission/roles', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateRolePermissions() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async ({ code, permissionCodes }: { code: string; permissionCodes: PermissionCode[] }) =>
      (await api.put(`/permission/roles/${code}/permissions`, { permissionCodes })).data,
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteRole() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async (code: string) => {
      await api.delete(`/permission/roles/${code}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
