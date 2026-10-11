import type { AuditAction, AuditLog, User } from '@/api/contract'
import { store } from '@/mocks/store'

let seq = 13000

/**
 * Ghi audit. CHỈ dùng cho thay đổi danh mục và chuyển trạng thái phiếu.
 *
 * KHÔNG gọi cho biến động tồn — `StockMovement` đã là sổ đầy đủ, có
 * `createdBy`, `refType`, `refId`, `occurredAt`. Ghi cả hai là trùng dữ liệu
 * và hai bảng sẽ lệch nhau theo thời gian.
 *
 * `actorName` và `entityLabel` lưu ngay lúc ghi: nếu thuốc đổi tên sau đó,
 * audit phải ghi tên LÚC XẢY RA, không phải tên hiện tại.
 */
export function recordAudit(input: {
  actor: User
  action: AuditAction
  entityType: string
  entityId: string
  entityLabel: string
  summary: string
  branchId?: string
}): AuditLog {
  const log: AuditLog = {
    id: `audit-${++seq}`,
    actorId: input.actor.id,
    actorName: input.actor.fullName,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    entityLabel: input.entityLabel,
    summary: input.summary,
    branchId: input.branchId,
    at: new Date().toISOString(),
  }
  store.auditLogs.push(log)
  return log
}
