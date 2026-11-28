import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { drugConversionInputSchema, type DrugConversionInput, type Unit } from '@/api/contract'
import { DrugFormPriceCard } from './drug-form-price-card'
import { DrugUnitConversionEditor } from './drug-unit-conversion-editor'
import {
  changedSavedUnits,
  describeConversion,
  rowsAfterBaseUnitChange,
  suggestedSellPrice,
} from './drug-unit-conversion-utils'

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


describe('suggestedSellPrice / describeConversion', () => {
  it('gợi ý = hệ số × giá đơn vị nhỏ nhất; thiếu giá hoặc hệ số ≤ 1 → 0', () => {
    expect(suggestedSellPrice(10, 1000)).toBe(10_000)
    expect(suggestedSellPrice(100, 1500)).toBe(150_000)
    expect(suggestedSellPrice(1, 1000)).toBe(0)
    expect(suggestedSellPrice(10, 0)).toBe(0)
    expect(suggestedSellPrice(10, undefined)).toBe(0)
  })

  it('đọc thành câu "1 hộp gồm 100 viên", kèm đơn vị trung gian khi chia hết', () => {
    expect(describeConversion('hộp', 100, 'viên')).toBe('1 hộp gồm 100 viên')
    expect(describeConversion('hộp', 100, 'viên', [{ name: 'vỉ', factor: 10 }, { name: 'hộp', factor: 100 }]))
      .toBe('1 hộp gồm 100 viên (= 10 vỉ)')
    expect(describeConversion('hộp', 25, 'viên', [{ name: 'vỉ', factor: 10 }])).toBe('1 hộp gồm 25 viên')
  })
})

const units: Unit[] = [
  { id: 'vien', code: 'VIEN', name: 'Viên', note: null },
  { id: 'vi', code: 'VI', name: 'Vỉ', note: null },
  { id: 'hop', code: 'HOP', name: 'Hộp', note: null },
]

/** Thẻ giá + bảng đơn vị dùng chung 1 state conversions như form thật. */
function Harness({ initial, baseUnitId }: { initial: DrugConversionInput[]; baseUnitId: string }) {
  const [rows, setRows] = useState(initial)
  return (
    <div>
      <DrugFormPriceCard baseUnitId={baseUnitId} baseUnitName='Viên' conversions={rows} onConversionsChange={setRows} />
      <DrugUnitConversionEditor
        value={rows}
        onChange={setRows}
        baseUnitId={baseUnitId}
        units={units}
        baseUnitSelect={<span>chọn</span>}
      />
    </div>
  )
}

const conv = (unitId: string, factor: number, sellPrice = 0): DrugConversionInput => ({
  unitId, factor, sellPrice, allowLooseSale: true,
})

describe('DrugUnitConversionEditor + DrugFormPriceCard', () => {
  it('nhập giá ở dòng đơn vị nhỏ nhất ↔ ô Giá bán thẻ trên đồng bộ 2 chiều', async () => {
    const s = await render(<Harness baseUnitId='vien' initial={[conv('vien', 1)]} />)
    const rowPrice = s.getByLabelText('Giá bán đơn vị nhỏ nhất')
    const cardPrice = s.getByLabelText('Giá bán', { exact: true })
    await userEvent.fill(rowPrice, '1500')
    await expect.element(cardPrice).toHaveValue('1.500')
    await userEvent.fill(cardPrice, '2000')
    await expect.element(rowPrice).toHaveValue('2.000')
    await expect.element(s.getByText('Giá bán / viên')).toBeInTheDocument()
  })

  it('đơn vị lớn: câu quy cách + gợi ý giá, bấm gợi ý mới điền, không ghi đè giá đã nhập', async () => {
    const s = await render(
      <Harness baseUnitId='vien' initial={[conv('vien', 1, 1000), conv('vi', 10, 9500), conv('hop', 100)]} />
    )
    await expect.element(s.getByText('1 hộp gồm 100 viên (= 10 vỉ)')).toBeInTheDocument()
    await expect.element(s.getByText('1 vỉ gồm 10 viên')).toBeInTheDocument()
    // Giá vỉ đã nhập giữ nguyên, chỉ hiện gợi ý.
    await expect.element(s.getByLabelText('Giá bán vỉ')).toHaveValue('9.500')
    await expect.element(s.getByRole('button', { name: /Gợi ý 10\.000/ })).toBeInTheDocument()
    await s.getByRole('button', { name: /Gợi ý 100\.000/ }).click()
    await expect.element(s.getByLabelText('Giá bán hộp')).toHaveValue('100.000')
    expect(s.getByRole('button', { name: /Gợi ý 100\.000/ }).query()).toBeNull()
    // Đổi giá lẻ: gợi ý cập nhật theo, giá đã điền vẫn giữ.
    await userEvent.fill(s.getByLabelText('Giá bán đơn vị nhỏ nhất'), '1200')
    await expect.element(s.getByRole('button', { name: /Gợi ý 12\.000/ })).toBeInTheDocument()
    await expect.element(s.getByLabelText('Giá bán vỉ')).toHaveValue('9.500')
    await expect.element(s.getByLabelText('Giá bán hộp')).toHaveValue('100.000')
  })

  it('chưa chọn đơn vị: ô giá khoá, có nút đưa tới ô chọn đơn vị', async () => {
    const s = await render(<Harness baseUnitId='' initial={[]} />)
    await expect.element(s.getByLabelText('Giá bán', { exact: true })).toBeDisabled()
    await expect.element(s.getByLabelText('Giá bán đơn vị nhỏ nhất')).toBeDisabled()
    await expect.element(s.getByRole('button', { name: 'Chọn đơn vị' })).toBeInTheDocument()
  })
})

describe('rowsAfterBaseUnitChange (chọn tay hoặc điền từ DQG)', () => {
  it('đổi đơn vị nhỏ nhất: dòng gốc cũ đổi đơn vị, giữ giá + mã vạch, không bị đẩy xuống đơn vị lớn', () => {
    const rows = [{ ...conv('vien', 1, 1000), barcode: 'B1' }, conv('hop', 100, 90_000)]
    expect(rowsAfterBaseUnitChange(rows, 'vien', 'vi')).toEqual([
      { ...conv('vi', 1, 1000), barcode: 'B1' },
      conv('hop', 100, 90_000),
    ])
  })

  it('chưa có đơn vị cũ / đơn vị mới đã có dòng / không đổi → như withBaseUnitRow', () => {
    expect(rowsAfterBaseUnitChange([], undefined, 'vien')).toEqual([conv('vien', 1)])
    expect(rowsAfterBaseUnitChange([conv('vien', 1, 1000), conv('hop', 100)], 'vien', 'hop'))
      .toEqual([conv('vien', 1, 1000), conv('hop', 1)])
    expect(rowsAfterBaseUnitChange([conv('vien', 1, 1000)], 'vien', 'vien')).toEqual([conv('vien', 1, 1000)])
  })
})

describe('nhãn ô (trình đọc màn hình)', () => {
  it('dòng đơn vị lớn chưa chọn đơn vị gọi theo thứ tự, không trùng nhãn', async () => {
    const s = await render(<Harness baseUnitId='vien' initial={[conv('vien', 1), conv('', 2), conv('', 3)]} />)
    await expect.element(s.getByLabelText('Tên đơn vị lớn thứ 1')).toBeInTheDocument()
    await expect.element(s.getByLabelText('Tên đơn vị lớn thứ 2')).toBeInTheDocument()
    await expect.element(s.getByLabelText('Giá bán đơn vị lớn thứ 2')).toBeInTheDocument()
    await expect.element(s.getByLabelText('Mã vạch đơn vị lớn thứ 1')).toBeInTheDocument()
  })
})

describe('thêm đơn vị lớn hơn', () => {
  it('dòng mới ở dưới cùng, hệ số trống, không báo trùng; gõ hệ số không nhảy dòng; payload đúng', async () => {
    const s = await render(<Harness baseUnitId='vien' initial={[conv('vien', 1), conv('vi', 10)]} />)
    await s.getByRole('button', { name: /Thêm đơn vị lớn hơn/ }).click()
    const factor = s.getByLabelText('Số viên trong 1 đơn vị lớn thứ 2')
    await expect.element(factor).toHaveValue('')
    expect(s.getByText('Hai đơn vị không được có cùng hệ số quy đổi').query()).toBeNull()
    await userEvent.fill(factor, '100')
    // Vẫn là dòng thứ 2 (dưới Vỉ), không bị sắp xếp lại.
    await expect.element(s.getByLabelText('Số viên trong 1 vỉ')).toHaveValue('10')
    await expect.element(s.getByLabelText('Số viên trong 1 đơn vị lớn thứ 2')).toHaveValue('100')
    await userEvent.fill(factor, '5')
    await expect.element(s.getByLabelText('Số viên trong 1 đơn vị lớn thứ 2')).toHaveValue('5')
    await userEvent.fill(factor, '10')
    await expect.element(s.getByText('Hai đơn vị không được có cùng hệ số quy đổi')).toBeInTheDocument()
  })

  it('hệ số trống bị schema chặn khi lưu, hệ số đã nhập hợp lệ', () => {
    expect(drugConversionInputSchema.safeParse(conv('hop', 0)).success).toBe(false)
    expect(drugConversionInputSchema.safeParse(conv('hop', 100)).success).toBe(true)
  })
})

describe('dòng không theo thứ tự hệ số', () => {
  it('sửa hệ số vỉ và xoá hộp đúng dòng, dòng còn lại giữ nguyên', async () => {
    const s = await render(
      <Harness baseUnitId='vien' initial={[conv('hop', 100, 9), conv('vien', 1, 1), conv('vi', 10, 5)]} />
    )
    await userEvent.fill(s.getByLabelText('Số viên trong 1 vỉ'), '20')
    await expect.element(s.getByLabelText('Số viên trong 1 vỉ')).toHaveValue('20')
    await expect.element(s.getByLabelText('Số viên trong 1 hộp')).toHaveValue('100')
    await s.getByLabelText('Số viên trong 1 hộp').element().closest('div.grid')!
      .querySelector<HTMLButtonElement>('button[aria-label="Xoá đơn vị"]')!.click()
    expect(s.getByLabelText('Số viên trong 1 hộp').query()).toBeNull()
    await expect.element(s.getByLabelText('Số viên trong 1 vỉ')).toHaveValue('20')
    await expect.element(s.getByLabelText('Giá bán vỉ')).toHaveValue('5')
    await expect.element(s.getByLabelText('Giá bán đơn vị nhỏ nhất')).toHaveValue('1')
  })
})
