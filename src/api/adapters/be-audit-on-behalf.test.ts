import { describe, expect, it } from 'vitest'
import { beOnBehalfOf, describeBeAudit } from './be-audit-describe'

describe('beOnBehalfOf (BE 20/11 — quản lý thao tác hộ)', () => {
  it('đọc metadata.onBehalfOf; thiếu → null', () => {
    expect(beOnBehalfOf({ onBehalfOf: { userId: 'u1', fullName: 'Nhân viên A' } })).toEqual({ userId: 'u1', fullName: 'Nhân viên A' })
    expect(beOnBehalfOf({ changedFields: ['note'] })).toBeNull()
    expect(beOnBehalfOf(null)).toBeNull()
  })

  it('tóm tắt nhật ký có đuôi "Làm hộ đơn của …"', () => {
    const { summary } = describeBeAudit({
      action: 'STATUS_CHANGE', entityType: 'ORDER', entityId: 'o1',
      before: { status: 'PENDING' }, after: { status: 'COMPLETED' },
      metadata: { onBehalfOf: { userId: 'u1', fullName: 'Nhân viên A' } },
    })
    expect(summary).toContain('Làm hộ đơn của Nhân viên A')
  })
})
