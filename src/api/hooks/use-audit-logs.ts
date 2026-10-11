import { useQuery } from '@tanstack/react-query'
import { auditLogSchema, paginatedSchema } from '@/api/contract'
import { api } from '@/api/client'

const pageSchema = paginatedSchema(auditLogSchema)

export interface UseAuditLogsParams {
  q?: string
  entityType?: string
  action?: string
  actorId?: string
  branchIds?: string[]
  page?: number
  pageSize?: number
}

/** Mảng nối bằng dấu phẩy, cùng quy ước với use-drugs.ts. */
const csv = (xs?: string[]) => (xs && xs.length > 0 ? xs.join(',') : undefined)

export function useAuditLogs(params: UseAuditLogsParams) {
  return useQuery({
    // Toàn bộ tham số lọc (gồm branchIds) nằm trong key để không hiện cache cũ.
    queryKey: ['audit-logs', { ...params, branchIds: csv(params.branchIds) ?? 'all' }],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const { branchIds, ...rest } = params
      const { data } = await api.get('/audit-logs', {
        params: { ...rest, branchIds: csv(branchIds) },
      })
      return pageSchema.parse(data)
    },
  })
}
