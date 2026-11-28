import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { PickedDrug } from './doc-drug-search'
import { categoryScopeOf, filterPickerDrugs, lotDrugIdsOf, pickerTotalHint, restrictDrugsToIds, EMPTY_PICKER_FILTERS, type PickerDrug } from './doc-drug-picker-filter'
import { DocDrugPickerView, type DocDrugPickerViewProps, type PickerAddSource } from './doc-drug-picker-view'

const isoInDays = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const drug = (id: string, name: string, extra: Partial<PickerDrug> = {}): PickerDrug => ({
  id, code: id.toUpperCase(), name, genericName: '', strength: '', baseUnitId: 'u1', categoryId: 'c1',
  manufacturer: 'DHG', locationIds: [], minStock: 0, lastPurchaseCost: 1000, avgCost: 900, ...extra,
})

const DRUGS = [
  drug('a', 'Paracetamol', { genericName: 'Paracetamol', strength: '500mg', minStock: 10, categoryId: 'c2' }),
  drug('b', 'Amoxicillin', { manufacturer: 'Imexpharm', locationIds: ['l1'] }),
  drug('c', 'Vitamin C', { categoryId: 'c3' }),
]
const CATS = [{ id: 'c1', name: 'Thuốc', parentId: null }, { id: 'c2', name: 'Giảm đau', parentId: 'c1' }, { id: 'c3', name: 'TPCN', parentId: null }]
const ON_HAND = new Map([['a', 5], ['b', 0], ['c', 30]])

function Harness(props: Partial<DocDrugPickerViewProps> & { added?: string[]; onAddSpy: (d: PickedDrug[], s: PickerAddSource) => void }) {
  const [search, setSearch] = useState('')
  const { added = [], onAddSpy, ...rest } = props
  return (
    <DocDrugPickerView
      drugs={DRUGS}
      search={search}
      onSearchChange={setSearch}
      categories={CATS}
      locations={[{ id: 'l1', name: 'Kệ A' }]}
      unitName={() => 'Viên'}
      ctx={{ onHand: ON_HAND, addedIds: new Set(added), categoryScope: categoryScopeOf(CATS) }}
      onAdd={onAddSpy}
      {...rest}
    />
  )
}

describe('filterPickerDrugs', () => {
  const ctx = { onHand: ON_HAND, addedIds: new Set(['c']), categoryScope: categoryScopeOf(CATS) }
  const ids = (f: Partial<typeof EMPTY_PICKER_FILTERS>, extra = {}) =>
    filterPickerDrugs(DRUGS, { ...EMPTY_PICKER_FILTERS, ...f }, { ...ctx, ...extra }).map((d) => d.id)

  it('lọc nhóm (gồm nhóm con), NSX, vị trí, sắp hết, còn tồn, chưa có trên phiếu', () => {
    expect(ids({ categoryId: 'c1' })).toEqual(['a', 'b'])
    expect(ids({ manufacturer: 'Imexpharm' })).toEqual(['b'])
    expect(ids({ locationId: 'l1' })).toEqual(['b'])
    expect(ids({ lowStock: true })).toEqual(['a'])
    expect(ids({ inStock: true })).toEqual(['a', 'c'])
    expect(ids({ inStock: true }, { inStockIds: new Set(['b']) })).toEqual(['b'])
    expect(ids({ notAdded: true })).toEqual(['a', 'b'])
  })

  it('lọc lô hết hạn/sắp hết hạn theo HSD gần nhất', () => {
    const exp: Record<string, string> = { a: isoInDays(10), b: isoInDays(-1), c: isoInDays(200) }
    expect(ids({ nearExpiry: true }, { expiryOf: (id: string) => exp[id] })).toEqual(['a', 'b'])
  })
})

describe('DocDrugPickerView', () => {
  it('tích nhiều hàng rồi "Thêm N hàng đã chọn" gọi onAdd đúng thứ tự tích', async () => {
    const onAdd = vi.fn()
    const s = await render(<Harness onAddSpy={onAdd} />)
    await s.getByRole('checkbox', { name: 'Chọn Vitamin C' }).click()
    await s.getByRole('checkbox', { name: 'Chọn Paracetamol' }).click()
    const btn = s.getByRole('button', { name: 'Thêm 2 hàng đã chọn' })
    await btn.click()
    expect(onAdd).toHaveBeenCalledWith([{ id: 'c', name: 'Vitamin C' }, { id: 'a', name: 'Paracetamol' }], 'selection')
    await expect.element(s.getByRole('button', { name: 'Thêm hàng đã chọn' })).toBeDisabled()
  })

  it('bấm đúp một dòng thêm ngay', async () => {
    const onAdd = vi.fn()
    const s = await render(<Harness onAddSpy={onAdd} />)
    await userEvent.dblClick(s.getByText('Amoxicillin'))
    expect(onAdd).toHaveBeenLastCalledWith([{ id: 'b', name: 'Amoxicillin' }], 'double-click')
  })

  it('hàng đã có trên phiếu hiện "Đã thêm", không tích được, bấm đúp không thêm', async () => {
    const onAdd = vi.fn()
    const s = await render(<Harness onAddSpy={onAdd} added={['a']} />)
    await expect.element(s.getByText('Đã thêm')).toBeInTheDocument()
    await expect.element(s.getByRole('checkbox', { name: 'Chọn Paracetamol' })).toBeDisabled()
    await userEvent.dblClick(s.getByText('Paracetamol', { exact: true }).first())
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('ô tích bộ lọc "Chỉ hàng còn tồn" + chỉ hiện bộ lọc được bật', async () => {
    const onAdd = vi.fn()
    const s = await render(<Harness onAddSpy={onAdd} filters={{ inStock: true }} costColumn={{ label: 'Giá nhập cuối', of: (d) => d.lastPurchaseCost }} />)
    await expect.element(s.getByRole('combobox', { name: 'Nhóm hàng' })).not.toBeInTheDocument()
    await expect.element(s.getByText('Giá nhập cuối')).toBeInTheDocument()
    await expect.element(s.getByText('Amoxicillin')).toBeInTheDocument()
    await s.getByText('Chỉ hàng còn tồn').click()
    await expect.element(s.getByText('Amoxicillin')).not.toBeInTheDocument()
    await expect.element(s.getByText('2 hàng', { exact: false })).toBeInTheDocument()
  })

  it('Enter trên dòng đang focus thêm ngay; Space tích chọn', async () => {
    const onAdd = vi.fn()
    const s = await render(<Harness onAddSpy={onAdd} />)
    const row = s.getByRole('row').filter({ hasText: 'Vitamin C' })
    ;(row.element() as HTMLElement).focus()
    await userEvent.keyboard(' ')
    await expect.element(s.getByRole('checkbox', { name: 'Chọn Vitamin C' })).toBeChecked()
    await userEvent.keyboard('{Enter}')
    expect(onAdd).toHaveBeenLastCalledWith([{ id: 'c', name: 'Vitamin C' }], 'double-click')
  })

  it('danh sách bị cắt (total > số đã tải) thì hiện gợi ý gõ từ khoá', async () => {
    const s = await render(<Harness onAddSpy={vi.fn()} totalAvailable={1500} />)
    await expect.element(s.getByText('Chỉ tải 3/1.500 hàng', { exact: false })).toBeInTheDocument()
  })
})

describe('lọc hàng theo lô có ở chi nhánh (Kiểm kho)', () => {
  it('lotDrugIdsOf gồm cả lô tồn 0; restrictDrugsToIds ẩn hàng chưa có lô', () => {
    const ids = lotDrugIdsOf([{ drugId: 'a' }, { drugId: 'a' }, { drugId: 'b' }])
    expect([...ids].sort()).toEqual(['a', 'b'])
    expect(restrictDrugsToIds(DRUGS, ids).map((d) => d.id)).toEqual(['a', 'b'])
  })
  it('không truyền tập → giữ nguyên danh sách (xuất huỷ/xuất nội bộ/trả/chuyển)', () => {
    expect(restrictDrugsToIds(DRUGS, undefined)).toBe(DRUGS)
  })
})

describe('pickerTotalHint', () => {
  it('không giới hạn → tổng /drugs như cũ', () => {
    expect(pickerTotalHint({ total: 1500, items: [1, 2] }, false)).toBe(1500)
  })
  it('có giới hạn: chỉ báo khi trang /drugs bị cắt', () => {
    expect(pickerTotalHint({ total: 1500, items: [1, 2] }, true)).toBe(1500)
    expect(pickerTotalHint({ total: 2, items: [1, 2] }, true)).toBeUndefined()
    expect(pickerTotalHint(undefined, true)).toBeUndefined()
  })
})
