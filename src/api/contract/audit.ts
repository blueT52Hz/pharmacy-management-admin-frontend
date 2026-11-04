import { z } from 'zod'
import { idSchema } from './common'

export const auditActionSchema = z.enum([
  'create', 'update', 'delete', 'deactivate', 'activate', 'status_change', 'override',
])
export type AuditAction = z.infer<typeof auditActionSchema>

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  create: 'Tạo mới',
  update: 'Cập nhật',
  delete: 'Xoá',
  deactivate: 'Ngừng sử dụng',
  activate: 'Kinh doanh lại',
  status_change: 'Đổi trạng thái',
  override: 'Ghi đè cảnh báo',
}

/**
 * Phần chỉ có khi đọc từ BE: before/after thô (jsonb), lý do, IP, tên chi nhánh (null = nhiều chi nhánh / toàn
 * hệ thống). Audit v2.1 (2026-11-05) thêm: mã sự kiện, mức nghiêm trọng, số tiền, danh sách chi nhánh, loại người
 * thao tác + mã vai trò lúc thao tác, metadata, mã truy vết (`requestId` = `traceId`, UUID).
 */
export const auditLogBeExtraSchema = z.object({
  before: z.unknown(),
  after: z.unknown(),
  reason: z.string().nullable(),
  ipAddress: z.string().nullable(),
  branchName: z.string().nullable(),
  event: z.string().nullable().default(null),
  severity: z.union([z.literal(0), z.literal(1), z.literal(2)]).nullable().default(null),
  /** Số tiền liên quan (chuỗi số từ BE) — vd giá trị hao hụt của phiếu điều chỉnh (trước ở `after.lossValue`). */
  amount: z.string().nullable().default(null),
  branchIds: z.array(z.string()).default([]),
  actorType: z.string().nullable().default(null),
  actorRoleCode: z.string().nullable().default(null),
  metadata: z.unknown().default(null),
  requestId: z.string().nullable().default(null),
})
export type AuditLogBeExtra = z.infer<typeof auditLogBeExtraSchema>

/** 4 action BE (enum `AuditAction`), dạng lowercase dùng cho Select lọc. */
export const BE_AUDIT_ACTIONS = ['create', 'update', 'delete', 'status_change'] as const

/** FE action → enum BE. deactivate/activate/override (mock) quy về STATUS_CHANGE (R13); lạ → undefined (không lọc). */
export function toBeAuditAction(a: string): 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE' | undefined {
  switch (a.toLowerCase()) {
    case 'create': return 'CREATE'
    case 'update': return 'UPDATE'
    case 'delete': return 'DELETE'
    case 'status_change':
    case 'deactivate':
    case 'activate':
    case 'override':
      return 'STATUS_CHANGE'
    default: return undefined
  }
}

export const auditLogSchema = z.object({
  id: idSchema,
  actorId: idSchema,
  actorName: z.string(),
  action: auditActionSchema,
  entityType: z.string().min(1),
  entityId: idSchema,
  /** Nhãn người đọc hiểu, ví dụ "Thuốc Paracetamol 500mg" hoặc "Phiếu PN20261002-001". */
  entityLabel: z.string(),
  /** Mô tả ngắn thay đổi, ví dụ "Nháp → Đã xác nhận". */
  summary: z.string(),
  branchId: idSchema.optional(),
  at: z.string().min(1),
  /** Chỉ có khi đọc từ BE (domain `audit-log` thật). */
  be: auditLogBeExtraSchema.optional(),
})
export type AuditLog = z.infer<typeof auditLogSchema>
