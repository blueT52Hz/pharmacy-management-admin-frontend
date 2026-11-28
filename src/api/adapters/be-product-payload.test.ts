import { describe, expect, it } from 'vitest'
import { beUpdateDrugSchema } from '@/features/drugs/components/drug-form-be-schema'
import { createDefaults, toFormValues } from '@/features/drugs/components/drug-form-values'
import type { UpdateDrugInput } from '@/api/contract'
import { toBeProductCreate, toBeProductPatch } from './be-product-payload'

/** Hàng hoá hợp lệ tối thiểu theo form (mã để trống như form Tạo mới). */
const goods = (overrides: Partial<UpdateDrugInput> = {}): UpdateDrugInput => ({
  ...createDefaults('goods'),
  name: 'Khẩu trang', categoryId: 'c1', baseUnitId: 'u1',
  conversions: [{ unitId: 'u1', factor: 1, allowLooseSale: true, sellPrice: 1000 }],
  ...overrides,
})

describe('mã hàng do BE tự sinh', () => {
  it('POST /product không gửi code (kể cả khi form còn giá trị)', () => {
    expect(toBeProductCreate(goods(), [])).not.toHaveProperty('code')
    expect(toBeProductCreate(goods({ code: 'SP0001' }), [])).not.toHaveProperty('code')
  })

  it('schema form chế độ BE không bắt buộc mã hàng', () => {
    expect(beUpdateDrugSchema.safeParse(goods()).success).toBe(true)
  })

  it('PATCH không gửi code khi mã không đổi (ô mã chỉ đọc)', () => {
    const initial = goods({ code: 'SP0011' })
    expect(toBeProductPatch({ ...initial, name: 'Khẩu trang 4 lớp' }, initial)).toEqual({ name: 'Khẩu trang 4 lớp' })
  })

  it('toFormValues giữ mã hiện tại để ô chỉ đọc hiển thị', () => {
    expect(toFormValues({ ...goods({ code: 'SP0011' }), id: 'p1' } as never).code).toBe('SP0011')
  })
})
