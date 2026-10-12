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
})
export type AuditLog = z.infer<typeof auditLogSchema>
