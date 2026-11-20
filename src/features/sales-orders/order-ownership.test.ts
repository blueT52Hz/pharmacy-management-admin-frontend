import { describe, expect, it } from 'vitest'
import { canHandleOrder, isOnBehalf, SYSTEM_ACTOR_ID } from './order-ownership'

describe('canHandleOrder (đơn chờ của người khác — BE 20/11)', () => {
  it('đơn của mình luôn được; của người khác cần order:handle-others', () => {
    expect(canHandleOrder({ createdBy: 'u1' }, 'u1', false)).toBe(true)
    expect(canHandleOrder({ createdBy: 'u2' }, 'u1', false)).toBe(false)
    expect(canHandleOrder({ createdBy: 'u2' }, 'u1', true)).toBe(true)
    expect(canHandleOrder({ createdBy: 'u2' }, undefined, false)).toBe(false)
  })
})

describe('isOnBehalf', () => {
  it('người thao tác khác người lập = làm hộ; hệ thống tự huỷ thì không', () => {
    expect(isOnBehalf({ createdBy: 'u1' }, 'u2')).toBe(true)
    expect(isOnBehalf({ createdBy: 'u1' }, 'u1')).toBe(false)
    expect(isOnBehalf({ createdBy: 'u1' }, undefined)).toBe(false)
    expect(isOnBehalf({ createdBy: 'u1' }, SYSTEM_ACTOR_ID)).toBe(false)
  })
})
