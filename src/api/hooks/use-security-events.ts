import { useInfiniteQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from '@/api/client'
import { feedRetry } from './use-audit-logs'

/**
 * Sự kiện bảo mật — `GET /security-events` (audit v2.1, 2026-11-05). Chỉ ADMIN/SUPER_ADMIN có `security-event:read`;
 * ADMIN không thấy sự kiện của SUPER_ADMIN. BE không trả `userAgent`; chỉ nhân viên, không có khách hàng.
 * Danh mục loại sự kiện là BẢN SAO `SECURITY_EVENTS` ở BE (`src/providers/security-event/security-events.ts`).
 */
export const SECURITY_EVENT_TYPE_LABELS: Record<string, string> = {
  'AUTH.LOGIN_OK': 'Đăng nhập thành công',
  'AUTH.LOGIN_FAILED': 'Đăng nhập sai',
  'AUTH.LOGIN_FAILED_BURST': 'Nhiều lần đăng nhập sai liên tiếp',
  'AUTH.BRUTE_FORCE_SUSPECTED': 'Nghi dò mật khẩu',
  'AUTH.REFRESH_DENIED_INACTIVE': 'Tài khoản đã khoá cố làm mới phiên',
  'AUTH.LOGOUT_ALL': 'Đăng xuất mọi thiết bị',
  'AUTH.PASSWORD_CHANGED': 'Đổi mật khẩu',
  'AUTH.PASSWORD_CHANGE_FAILED': 'Đổi mật khẩu thất bại',
  'AUTH.SESSIONS_REVOKED_BY_ADMIN': 'Quản trị thu hồi phiên đăng nhập',
  // Đa phiên (BE 2-12): metadata { limit, revokedCount } / { revokedSessionId }
  'AUTH.SESSION_LIMIT_EXCEEDED': 'Vượt số thiết bị đăng nhập, đăng xuất mọi thiết bị cũ',
  'AUTH.SESSION_REVOKED_BY_USER': 'Đăng xuất một thiết bị từ thiết bị khác',
}
export const SECURITY_EVENT_TYPES = Object.keys(SECURITY_EVENT_TYPE_LABELS)

export const securityOutcomeSchema = z.enum(['SUCCESS', 'DENIED', 'FAILED'])
export type SecurityOutcome = z.infer<typeof securityOutcomeSchema>
export const SECURITY_OUTCOME_LABELS: Record<SecurityOutcome, string> = {
  SUCCESS: 'Thành công',
  FAILED: 'Thất bại',
  DENIED: 'Bị chặn',
}

export const securityEventSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  type: z.string(),
  outcome: securityOutcomeSchema.or(z.string()),
  severity: z.coerce.number(),
  actorId: z.string().nullish(),
  actorRoleCode: z.string().nullish(),
  sessionId: z.string().nullish(),
  ipAddress: z.string().nullish(),
  requestId: z.string().nullish(),
  traceId: z.string().nullish(),
  metadata: z.unknown().nullish(),
  actor: z.object({ id: z.string(), fullName: z.string().nullish() }).nullish(),
})
export type SecurityEvent = z.infer<typeof securityEventSchema>

const pageSchema = z.object({
  items: z.array(securityEventSchema),
  nextCursor: z.string().nullish().transform((v) => v ?? null),
})

export interface SecurityEventFilter {
  types?: string[]
  outcome?: SecurityOutcome
  ip?: string
  actorId?: string
  /** `YYYY-MM-DD` giờ VN; có cả hai thì khoảng ≤ 90 ngày (BE 1002). */
  fromDate?: string
  toDate?: string
}

export const SECURITY_EVENT_MAX_DAYS = 90
const PAGE_SIZE = 50

/** Khoảng ngày hợp lệ cho BE (null = ổn hoặc không lọc ngày). */
export function securityRangeIssue(fromDate?: string, toDate?: string): string | null {
  if (!fromDate || !toDate) return null
  if (fromDate > toDate) return 'Ngày bắt đầu đang sau ngày kết thúc'
  const days = (Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000 + 1
  return days > SECURITY_EVENT_MAX_DAYS ? `Khoảng ngày tối đa ${SECURITY_EVENT_MAX_DAYS} ngày` : null
}

export const securityFeedKey = (filter: SecurityEventFilter) => ['security-events', filter] as const

/** Phân trang con trỏ ("Tải thêm"), mới nhất trước. Đổi bộ lọc → key mới → tự về trang đầu. */
export function useSecurityEventFeed(filter: SecurityEventFilter, enabled = true) {
  return useInfiniteQuery({
    queryKey: securityFeedKey(filter),
    enabled,
    staleTime: 0,
    // Như feed nhật ký: không tự tải lại khi quay lại tab, retry có giới hạn, huỷ request khi đổi lọc.
    refetchOnWindowFocus: false,
    retry: feedRetry,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.get('/security-events', {
        signal,
        params: {
          type: filter.types?.length ? filter.types.join(',') : undefined,
          outcome: filter.outcome,
          ip: filter.ip?.trim() || undefined,
          actorId: filter.actorId || undefined,
          fromDate: filter.fromDate || undefined,
          toDate: filter.toDate || undefined,
          cursor: pageParam,
          limit: PAGE_SIZE,
        },
      })
      return pageSchema.parse(data)
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}
