import { describe, expect, it } from 'vitest'
import { isNoExpiry } from './default-lot'

describe('isNoExpiry', () => {
  it('nhận HSD canh gác của FE (9999) và BE (2999, kể cả kèm giờ)', () => {
    expect(isNoExpiry('9999-12-31')).toBe(true)
    expect(isNoExpiry('2999-12-31')).toBe(true)
    expect(isNoExpiry('2999-12-31T00:00:00.000Z')).toBe(true)
    expect(isNoExpiry('2028-12-31')).toBe(false)
  })
})
