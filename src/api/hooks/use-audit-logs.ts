import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { auditLogSchema, paginatedSchema, toBeAuditAction, type AuditLog } from '@/api/contract'
import { beAuditPageSchema, toFeAuditLog } from '@/api/adapters/be-audit-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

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

/** Bảng mock phân trang số. Domain `audit-log` thật dùng `useAuditLogFeed` nên tắt ở đây. */
export function useAuditLogs(params: UseAuditLogsParams) {
  return useQuery({
    // Toàn bộ tham số lọc (gồm branchIds) nằm trong key để không hiện cache cũ.
    queryKey: ['audit-logs', { ...params, branchIds: csv(params.branchIds) ?? 'all' }],
    enabled: !isRealDomain('audit-log'),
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

/** Bộ lọc BE theo DTO `/audit-log`. Ngày `YYYY-MM-DD` giờ VN; `q` → `search`, `branchIds` nối dấu phẩy. */
export interface AuditLogBeFilter {
  branchId?: string
  branchIds?: string[]
  q?: string
  entityType?: string
  action?: string
  fromDate?: string
  toDate?: string
}

const AUDIT_PAGE_SIZE = 50

/** Nhật ký BE phân trang con trỏ ("Tải thêm"). Đổi bộ lọc → key mới → tự reset. */
export function useAuditLogFeed(filter: AuditLogBeFilter) {
  return useInfiniteQuery({
    queryKey: ['audit-logs', 'be', filter],
    enabled: isRealDomain('audit-log'),
    staleTime: 0,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }): Promise<{ items: AuditLog[]; nextCursor: string | null }> => {
      const { data } = await api.get('/audit-log', {
        params: {
          branchId: filter.branchId || undefined,
          branchIds: csv(filter.branchIds),
          search: filter.q?.trim() || undefined,
          entityType: filter.entityType || undefined,
          action: filter.action ? toBeAuditAction(filter.action) : undefined,
          fromDate: filter.fromDate || undefined,
          toDate: filter.toDate || undefined,
          cursor: pageParam,
          limit: AUDIT_PAGE_SIZE,
        },
      })
      const res = beAuditPageSchema.parse(data)
      return { items: res.items.map(toFeAuditLog), nextCursor: res.nextCursor }
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}
