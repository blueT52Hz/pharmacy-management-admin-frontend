import { useMutation, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { roleSchema, type Role, type RoleUpsertInput } from '@/api/contract'
import { api } from '@/api/client'
import { handledByCaller, useRbacInvalidate } from './use-rbac-invalidate'

export function useRoles() {
  return useQuery<Role[]>({
    queryKey: ['roles'],
    queryFn: async () => z.array(roleSchema).parse((await api.get('/roles')).data),
  })
}

export function useCreateRole() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async (input: RoleUpsertInput) =>
      roleSchema.parse((await api.post('/roles', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateRole() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: RoleUpsertInput }) =>
      roleSchema.parse((await api.put(`/roles/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeleteRole() {
  const invalidate = useRbacInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/roles/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
