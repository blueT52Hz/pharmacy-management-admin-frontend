import { describe, expect, it } from 'vitest'
import { drugConversionInputSchema } from '@/api/contract'
import { changedSavedUnits } from './drug-unit-conversion-editor'

const row = (unitId: string, factor: number) => ({
  unitId,
  factor,
  allowLooseSale: true,
  sellPrice: 0,
})

describe('changedSavedUnits', () => {
  it('chỉ báo đơn vị đã lưu bị đổi hệ số', () => {
    const saved = { vien: 1, hop: 10 }
    expect(
      changedSavedUnits(
        [row('vien', 1), row('hop', 20), row('vi', 5)],
        saved
      ).map((r) => r.unitId)
    ).toEqual(['hop'])
    expect(changedSavedUnits([row('hop', 20)], undefined)).toEqual([])
  })
})

describe('giới hạn số nhập (K7)', () => {
  it('hệ số > 1.000.000 hoặc giá > 1 tỷ bị chặn ở form', () => {
    expect(
      drugConversionInputSchema.safeParse(row('hop', 1_000_001)).success
    ).toBe(false)
    expect(
      drugConversionInputSchema.safeParse({
        ...row('hop', 10),
        sellPrice: 1_000_000_001,
      }).success
    ).toBe(false)
    expect(
      drugConversionInputSchema.safeParse({
        ...row('hop', 1_000_000),
        sellPrice: 1_000_000_000,
      }).success
    ).toBe(true)
  })
})
