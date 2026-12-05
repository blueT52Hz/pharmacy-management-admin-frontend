import { z } from 'zod'
import { auditActionSchema, type AuditLog } from '@/api/contract'
import { describeBeAudit } from './be-audit-describe'
import { auditEventLabel } from './be-audit-events'

const severitySchema = z.coerce.number().pipe(z.union([z.literal(0), z.literal(1), z.literal(2)]))

/**
 * Item `GET /audit-log`, `GET /audit-log/:id`, `GET /audit-log/entity/:type/:id` (BE). `before/after` là jsonb tuỳ
 * loại, có thể null; tiền có thể là chuỗi. Audit v2.1: thêm event/severity/amount/branchIds/actorType/actorRoleCode/
 * metadata/requestId; `traceId` = `requestId` (UUID). Dòng ghi trước v2.1 có thể thiếu các trường mới → nullish.
 */
export const beAuditLogSchema = z.object({
  id: z.string().min(1),
  createdAt: z.coerce.date(),
  action: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().min(1),
  before: z.unknown().nullish(),
  after: z.unknown().nullish(),
  reason: z.string().nullish(),
  ipAddress: z.string().nullish(),
  branch: z.object({ id: z.string(), code: z.string().nullish(), name: z.string() }).nullish(),
  /** Người thao tác; null với thao tác của hệ thống (`actorType` ≠ USER, vd đơn tự huỷ khi hết hạn giữ hàng). */
  actor: z.object({ id: z.string(), fullName: z.string() }).nullish(),
  /** Mã/tên đối tượng (sản phẩm: chỉ mã). null = loại chưa hỗ trợ. */
  entityLabel: z.string().nullish(),
  event: z.string().nullish(),
  severity: severitySchema.nullish(),
  amount: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? null : String(v))),
  branchIds: z.array(z.string()).nullish(),
  actorType: z.string().nullish(),
  actorRoleCode: z.string().nullish(),
  metadata: z.unknown().nullish(),
  requestId: z.string().nullish(),
  traceId: z.string().nullish(),
})
export type BeAuditLog = z.infer<typeof beAuditLogSchema>

/** Trang con trỏ: `nextCursor` null khi hết. */
export const beAuditPageSchema = z.object({
  items: z.array(beAuditLogSchema),
  nextCursor: z.string().nullish().transform((v) => v ?? null),
})

export function toFeAuditLog(raw: BeAuditLog): AuditLog {
  const lower = raw.action.toLowerCase()
  // Action lạ (BE thêm enum mới) → coi là cập nhật để không vỡ schema FE.
  const action = auditActionSchema.safeParse(lower).success ? (lower as AuditLog['action']) : 'update'
  const { entityLabel, summary } = describeBeAudit({
    action: raw.action,
    entityType: raw.entityType,
    entityId: raw.entityId,
    before: raw.before,
    after: raw.after,
    amount: raw.amount,
    metadata: raw.metadata,
  })
  const eventLabel = auditEventLabel(raw.event)
  return {
    id: raw.id,
    actorId: raw.actor?.id ?? '',
    actorName: raw.actor?.fullName ?? (raw.actorType && raw.actorType !== 'USER' ? 'Hệ thống' : '-'),
    action,
    entityType: raw.entityType,
    entityId: raw.entityId,
    // Ưu tiên nhãn BE (tra bảng gốc) — log cũ không có mã trong before/after.
    entityLabel: raw.entityLabel || entityLabel,
    // Có event (v2.1) → mở đầu bằng tên sự kiện rõ nghĩa; dòng cũ giữ tóm tắt tự dựng.
    summary: eventLabel ? `${eventLabel} · ${summary}` : summary,
    branchId: raw.branch?.id,
    at: raw.createdAt.toISOString(),
    be: {
      before: raw.before ?? null,
      after: raw.after ?? null,
      reason: raw.reason ?? null,
      ipAddress: raw.ipAddress ?? null,
      branchName: raw.branch?.name ?? null,
      event: raw.event ?? null,
      severity: raw.severity ?? null,
      amount: raw.amount,
      branchIds: raw.branchIds ?? [],
      actorType: raw.actorType ?? null,
      actorRoleCode: raw.actorRoleCode ?? null,
      metadata: raw.metadata ?? null,
      requestId: raw.requestId ?? raw.traceId ?? null,
    },
  }
}
