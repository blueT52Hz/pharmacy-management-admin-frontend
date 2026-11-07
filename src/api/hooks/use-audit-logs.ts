import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { auditLogSchema, paginatedSchema, toBeAuditAction, type AuditLog } from '@/api/contract'
import { beAuditLogSchema, beAuditPageSchema, toFeAuditLog } from '@/api/adapters/be-audit-adapter'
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

/**
 * Bộ lọc BE theo DTO `/audit-log`. Ngày `YYYY-MM-DD` giờ VN; `q` → `search`, `branchIds`/`event` nối dấu phẩy.
 * `q` chỉ hợp lệ khi có đủ khoảng ngày ≤ 90 và ≥ 3 ký tự sau khi bỏ dấu (xem `auditSearchIssue`) — caller tự lọc.
 */
export interface AuditLogBeFilter {
  branchId?: string
  branchIds?: string[]
  q?: string
  entityType?: string
  action?: string
  event?: string[]
  /** Từ mức này trở lên. */
  severity?: 0 | 1 | 2
  /** Mọi thao tác của một người. */
  actorId?: string
  fromDate?: string
  toDate?: string
}

/** Audit v2.1: tìm theo từ khoá bắt buộc khoảng ngày ≤ 90 ngày và ≥ 3 ký tự sau khi bỏ dấu (BE trả 1002). */
export const AUDIT_SEARCH_MAX_DAYS = 90
export const AUDIT_SEARCH_MIN_CHARS = 3

const stripDiacritics = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')

/** Lý do chưa gửi được từ khoá tìm kiếm (null = hợp lệ hoặc không tìm). */
export function auditSearchIssue(q: string | undefined, fromDate?: string, toDate?: string): string | null {
  const term = q?.trim()
  if (!term) return null
  if (stripDiacritics(term).replace(/\s+/g, '').length < AUDIT_SEARCH_MIN_CHARS) {
    return `Từ khoá tìm kiếm cần ít nhất ${AUDIT_SEARCH_MIN_CHARS} ký tự`
  }
  if (!fromDate || !toDate) return 'Tìm theo từ khoá cần chọn đủ Từ ngày và Đến ngày'
  const days = (Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000 + 1
  if (days > AUDIT_SEARCH_MAX_DAYS) return `Tìm theo từ khoá chỉ trong khoảng tối đa ${AUDIT_SEARCH_MAX_DAYS} ngày`
  return null
}

const AUDIT_PAGE_SIZE = 50

/**
 * Retry cho feed nhật ký / sự kiện bảo mật: lỗi 4xx (sai tham số, thiếu quyền, ngoài phạm vi) không thử lại; lỗi khác
 * (mạng, 5xx, timeout) thử lại đúng 1 lần — retry mặc định 3 lần sẽ nhân tải khi BE đang quá tải. Request bị huỷ
 * (đổi lọc) không thử lại.
 */
export function feedRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof AxiosError) {
    if (error.code === AxiosError.ERR_CANCELED) return false
    const status = error.response?.status ?? 0
    if (status >= 400 && status < 500) return false
  }
  return failureCount < 1
}

export const auditFeedKey = (filter: AuditLogBeFilter) => ['audit-logs', 'be', filter] as const

/** Nhật ký BE phân trang con trỏ ("Tải thêm"). Đổi bộ lọc → key mới → tự reset. */
export function useAuditLogFeed(filter: AuditLogBeFilter) {
  return useInfiniteQuery({
    queryKey: auditFeedKey(filter),
    enabled: isRealDomain('audit-log'),
    staleTime: 0,
    // Đánh giá hiệu năng 2026-11-05: nhật ký không tự tải lại khi quay lại tab (tải lại mọi trang đã "Tải thêm"),
    // retry có giới hạn (`feedRetry`), huỷ request khi đổi lọc (`signal`).
    refetchOnWindowFocus: false,
    retry: feedRetry,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }): Promise<{ items: AuditLog[]; nextCursor: string | null }> => {
      const { data } = await api.get('/audit-log', {
        // Đổi lọc → React Query huỷ request cũ (key cũ không còn người xem) thay vì để nó chạy hết.
        signal,
        params: {
          branchId: filter.branchId || undefined,
          branchIds: csv(filter.branchIds),
          search: filter.q?.trim() || undefined,
          entityType: filter.entityType || undefined,
          action: filter.action ? toBeAuditAction(filter.action) : undefined,
          event: csv(filter.event),
          severity: filter.severity,
          actorId: filter.actorId || undefined,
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

/**
 * Lịch sử của đúng một đối tượng: `GET /audit-log/entity/:type/:id` (audit v2.1), con trỏ như danh sách.
 * `target` null = không gọi (sheet đóng hoặc chưa bấm xem lịch sử).
 */
export function useAuditEntityHistory(target: { entityType: string; entityId: string } | null) {
  return useInfiniteQuery({
    queryKey: ['audit-logs', 'be', 'entity', target?.entityType, target?.entityId],
    enabled: isRealDomain('audit-log') && !!target,
    staleTime: 0,
    // Đánh giá hiệu năng 2026-11-05: nhật ký không tự tải lại khi quay lại tab (tải lại mọi trang đã "Tải thêm"),
    // retry có giới hạn (`feedRetry`), huỷ request khi đổi lọc (`signal`).
    refetchOnWindowFocus: false,
    retry: feedRetry,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }): Promise<{ items: AuditLog[]; nextCursor: string | null }> => {
      const { data } = await api.get(
        `/audit-log/entity/${encodeURIComponent(target!.entityType)}/${encodeURIComponent(target!.entityId)}`,
        { signal, params: { cursor: pageParam, limit: AUDIT_PAGE_SIZE } }
      )
      const res = beAuditPageSchema.parse(data)
      return { items: res.items.map(toFeAuditLog), nextCursor: res.nextCursor }
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}

/** Một dòng nhật ký theo id: `GET /audit-log/:id` (audit v2.1; 404 nếu ngoài phạm vi) — mở thẳng từ link. */
export function useAuditLogEntry(id: string | undefined) {
  return useQuery({
    queryKey: ['audit-logs', 'be', 'entry', id],
    enabled: isRealDomain('audit-log') && !!id,
    refetchOnWindowFocus: false,
    retry: feedRetry,
    queryFn: async ({ signal }) =>
      toFeAuditLog(beAuditLogSchema.parse((await api.get(`/audit-log/${encodeURIComponent(id!)}`, { signal })).data)),
  })
}
