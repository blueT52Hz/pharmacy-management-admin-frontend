import { describe, expect, it } from 'vitest'
import { auditSearchIssue } from '@/api/hooks/use-audit-logs'
import { beAuditLogSchema, toFeAuditLog } from './be-audit-adapter'

const base = {
  id: 'log-1',
  createdAt: '2026-11-05T03:00:00.000Z',
  action: 'STATUS_CHANGE',
  entityType: 'orders',
  entityId: 'ord-1',
  before: { status: 'COMPLETED' },
  after: { status: 'CANCELLED' },
  reason: 'Khách trả hàng',
  ipAddress: '127.0.0.1',
  branch: { id: 'b1', code: 'CN1', name: 'Chi nhánh 1' },
  actor: { id: 'u1', fullName: 'Admin' },
  entityLabel: 'HD000123',
}

describe('toFeAuditLog (audit v2.1)', () => {
  it('đọc event/severity/amount/requestId và mở đầu tóm tắt bằng tên sự kiện', () => {
    const log = toFeAuditLog(
      beAuditLogSchema.parse({
        ...base,
        event: 'ORDER.VOID_PAID',
        severity: 2,
        amount: '150000',
        branchIds: ['b1'],
        actorType: 'USER',
        actorRoleCode: 'ADMIN',
        metadata: null,
        requestId: '7d0f3c1e-1111-4222-8333-944455556666',
      })
    )
    expect(log.summary.startsWith('Huỷ hoá đơn đã thu · ')).toBe(true)
    expect(log.be).toMatchObject({
      event: 'ORDER.VOID_PAID',
      severity: 2,
      amount: '150000',
      actorRoleCode: 'ADMIN',
      requestId: '7d0f3c1e-1111-4222-8333-944455556666',
    })
  })

  it('dòng cũ (trước v2.1) thiếu trường mới vẫn đọc được', () => {
    const log = toFeAuditLog(beAuditLogSchema.parse(base))
    expect(log.be).toMatchObject({ event: null, severity: null, amount: null, branchIds: [], requestId: null })
    expect(log.summary).toContain('Hoàn tất → Đã huỷ')
  })

  it('thao tác của hệ thống (không có actor) hiện "Hệ thống"', () => {
    const log = toFeAuditLog(
      beAuditLogSchema.parse({ ...base, actor: null, actorType: 'SYSTEM', event: 'ORDER.AUTO_EXPIRED' })
    )
    expect(log.actorName).toBe('Hệ thống')
  })

  it('metadata.changedFields chỉ hiện tên trường, số tiền điều chỉnh kho lấy từ amount', () => {
    const user = toFeAuditLog(
      beAuditLogSchema.parse({
        ...base,
        action: 'UPDATE',
        entityType: 'users',
        before: null,
        after: null,
        event: 'USER.UPDATED',
        metadata: { changedFields: ['address', 'email'] },
      })
    )
    expect(user.summary).toContain('Đổi: Địa chỉ, Email')

    const adj = toFeAuditLog(
      beAuditLogSchema.parse({
        ...base,
        entityType: 'stock_adjustments',
        before: { status: 'DRAFT' },
        after: { status: 'CONFIRMED' },
        event: 'DISPOSAL.CONFIRMED',
        amount: 42500,
      })
    )
    expect(adj.summary).toContain('Số tiền: 42.500 ₫')
  })
})

describe('auditSearchIssue', () => {
  it('bắt buộc ≥ 3 ký tự sau khi bỏ dấu và đủ khoảng ngày ≤ 90', () => {
    expect(auditSearchIssue(undefined)).toBeNull()
    expect(auditSearchIssue('  ')).toBeNull()
    expect(auditSearchIssue('hđ', '2026-11-01', '2026-11-05')).toMatch(/3 ký tự/)
    expect(auditSearchIssue('HD001')).toMatch(/Từ ngày và Đến ngày/)
    expect(auditSearchIssue('HD001', '2026-08-01', '2026-11-05')).toMatch(/90 ngày/)
    expect(auditSearchIssue('HD001', '2026-08-08', '2026-11-05')).toBeNull()
  })
})

describe('auditEventLabel', () => {
  it('event cũ do BE tự gán khi nâng cấp (không có trong danh mục) vẫn ra tiếng Việt', async () => {
    const { auditEventLabel } = await import('./be-audit-events')
    expect(auditEventLabel('GOODS_RECEIPT.STATUS_CHANGED')).toBe('Đổi trạng thái phiếu nhập')
    expect(auditEventLabel('SUPPLIER_PAYMENT.STATUS_CHANGED')).toBe('Đổi trạng thái phiếu chi NCC')
    expect(auditEventLabel('ORDER.VOID_PAID')).toBe('Huỷ hoá đơn đã thu')
    expect(auditEventLabel('LA.KY_LA')).toBe('LA.KY_LA')
  })
})
