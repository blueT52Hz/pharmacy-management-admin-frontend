import { z } from 'zod'
import { auditActionSchema, type AuditLog } from '@/api/contract'
import { describeBeAudit } from './be-audit-describe'

/** Item `GET /audit-log` (BE). `before/after` là jsonb tuỳ loại, có thể null; tiền có thể là chuỗi. */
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
  actor: z.object({ id: z.string(), fullName: z.string() }),
  /** Mã/tên đối tượng BE tra lúc đọc; null = loại chưa hỗ trợ. */
  entityLabel: z.string().nullish(),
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
  })
  return {
    id: raw.id,
    actorId: raw.actor.id,
    actorName: raw.actor.fullName,
    action,
    entityType: raw.entityType,
    entityId: raw.entityId,
    // Ưu tiên nhãn BE (tra bảng gốc) — log cũ không có mã trong before/after.
    entityLabel: raw.entityLabel || entityLabel,
    summary,
    branchId: raw.branch?.id,
    at: raw.createdAt.toISOString(),
    be: {
      before: raw.before ?? null,
      after: raw.after ?? null,
      reason: raw.reason ?? null,
      ipAddress: raw.ipAddress ?? null,
      branchName: raw.branch?.name ?? null,
    },
  }
}
