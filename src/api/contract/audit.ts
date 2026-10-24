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

/** Phần chỉ có khi đọc từ BE: before/after thô (jsonb), lý do, IP, tên chi nhánh (null = toàn hệ thống). */
export const auditLogBeExtraSchema = z.object({
  before: z.unknown(),
  after: z.unknown(),
  reason: z.string().nullable(),
  ipAddress: z.string().nullable(),
  branchName: z.string().nullable(),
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
