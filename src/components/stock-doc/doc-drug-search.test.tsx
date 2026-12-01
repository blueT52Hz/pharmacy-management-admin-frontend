import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

const hit = (id: string, extra: object = {}) => ({
  id, code: id.toUpperCase(), name: `Thuốc ${id}`, barcode: '', registrationNumber: '', image: null, type: 'DRUG',
  status: 'ACTIVE', unit: { id: 'u', code: 'V', name: 'Viên' }, qtyOnHand: 7, hasLot: true, lastPurchaseCost: null, avgCost: null, ...extra,
})
const search = vi.hoisted(() => vi.fn())
const fetchNow = vi.hoisted(() => vi.fn())
vi.mock('@/api/hooks/use-branch-product-search', () => ({ useBranchProductSearch: search, fetchBranchProductSearch: fetchNow }))
vi.mock('./doc-category-picker-dialog', () => ({ DocCategoryPickerDialog: () => null }))

import { DocDrugSearch } from './doc-drug-search'

const ok = (hits: object[]) => ({ data: { hits }, isFetching: false, isPlaceholderData: false, isError: false, refetch: vi.fn() })

describe('DocDrugSearch', () => {
  it('gõ 1 ký tự vẫn ra kết quả, truyền đúng scope/branchId; hiện SĐK, barcode, tồn, giá', async () => {
    search.mockReturnValue(ok([hit('a', { registrationNumber: 'VD-1', barcode: '893', lastPurchaseCost: 1500 })]))
    const s = await render(<DocDrugSearch branchId='b1' scope='chain' showCost onPick={() => {}} />)
    await userEvent.type(s.getByRole('textbox'), 'n')
    await expect.element(s.getByText('Thuốc a')).toBeInTheDocument()
    await expect.element(s.getByText(/A · VD-1 · 893/)).toBeInTheDocument()
    await expect.element(s.getByText(/Giá: 1\.500/)).toBeInTheDocument()
    await expect.element(s.getByText(/Tồn: 7/)).toBeInTheDocument()
    await vi.waitFor(() => expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ branchId: 'b1', scope: 'chain', q: 'n', enabled: true })))
  })

  it('không showCost → ẩn giá; Enter chọn hàng đầu và xoá chữ', async () => {
    search.mockReturnValue(ok([hit('a', { lastPurchaseCost: 1500 }), hit('b')]))
    const onPick = vi.fn()
    const s = await render(<DocDrugSearch branchId='b1' scope='branch-in-stock' onPick={onPick} />)
    const input = s.getByRole('textbox')
    await userEvent.type(input, 'thu')
    await expect.element(s.getByText('Thuốc b')).toBeInTheDocument()
    expect(s.getByText(/Giá:/).query()).toBeNull()
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(onPick).toHaveBeenCalledWith({ id: 'b', name: 'Thuốc b' })
    await expect.element(input).toHaveValue('')
  })

  it('rỗng → "Không tìm thấy hàng hóa"', async () => {
    search.mockReturnValue(ok([]))
    const s = await render(<DocDrugSearch branchId='b1' scope='branch-known' onPick={() => {}} />)
    await userEvent.type(s.getByRole('textbox'), 'zzz')
    await expect.element(s.getByText('Không tìm thấy hàng hóa')).toBeInTheDocument()
  })

  it('lỗi tải → "Không tải được", KHÔNG phải "Không tìm thấy"', async () => {
    search.mockReturnValue({ data: undefined, isFetching: false, isPlaceholderData: false, isError: true, refetch: vi.fn() })
    const s = await render(<DocDrugSearch branchId='b1' scope='branch-known' onPick={() => {}} />)
    await userEvent.type(s.getByRole('textbox'), 'n')
    await expect.element(s.getByText(/Không tải được, thử lại/)).toBeInTheDocument()
    expect(s.getByText('Không tìm thấy hàng hóa').query()).toBeNull()
  })

  it('F3 focus ô tìm; có onPickGroups thì hiện nút chọn nhóm', async () => {
    search.mockReturnValue(ok([]))
    const s = await render(<DocDrugSearch branchId='b1' scope='chain' onPick={() => {}} onPickGroups={() => {}} />)
    await userEvent.keyboard('{F3}')
    await expect.element(s.getByRole('textbox')).toHaveFocus()
    await expect.element(s.getByRole('button', { name: 'Chọn nhóm hàng' })).toBeInTheDocument()
  })

  it('Enter khi ô đang hiện kết quả của từ khoá CŨ (placeholder) → KHÔNG chọn nhầm, giữ chữ', async () => {
    search.mockReturnValue({ ...ok([hit('a')]), isPlaceholderData: true })
    const onPick = vi.fn()
    const s = await render(<DocDrugSearch branchId='b1' scope='chain' onPick={onPick} />)
    const input = s.getByRole('textbox')
    await userEvent.type(input, 'abc')
    await expect.element(s.getByText('Thuốc a')).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 300)) // qua debounce: q === text, chỉ còn cờ placeholder chặn
    await userEvent.keyboard('{Enter}')
    expect(onPick).not.toHaveBeenCalled()
    await expect.element(input).toHaveValue('abc')
  })

  it('máy quét: Enter ngay sau khi quét (trước debounce 200ms) vẫn thêm đúng hàng khớp barcode', async () => {
    search.mockReturnValue(ok([]))
    fetchNow.mockResolvedValue({ hits: [hit('x', { barcode: '8930001' }), hit('y', { barcode: '89300019' })] })
    const onPick = vi.fn()
    const s = await render(<DocDrugSearch branchId='b1' scope='branch-in-stock' onPick={onPick} />)
    await userEvent.type(s.getByRole('textbox'), '8930001{Enter}')
    await vi.waitFor(() => expect(onPick).toHaveBeenCalledWith({ id: 'x', name: 'Thuốc x' }))
    expect(fetchNow).toHaveBeenCalledWith(expect.objectContaining({ branchId: 'b1', scope: 'branch-in-stock', q: '8930001' }))
    await expect.element(s.getByRole('textbox')).toHaveValue('')
  })

  it('máy quét: một kết quả duy nhất (không khớp chính xác) vẫn chọn; nhiều kết quả mơ hồ thì không tự chọn', async () => {
    search.mockReturnValue(ok([]))
    const onPick = vi.fn()
    fetchNow.mockReset()
    const s = await render(<DocDrugSearch branchId='b1' scope='chain' onPick={onPick} />)
    fetchNow.mockResolvedValueOnce({ hits: [hit('only')] })
    await userEvent.type(s.getByRole('textbox'), 'zz{Enter}')
    await vi.waitFor(() => expect(onPick).toHaveBeenCalledWith({ id: 'only', name: 'Thuốc only' }))
    onPick.mockClear()
    fetchNow.mockResolvedValueOnce({ hits: [hit('p'), hit('q')] })
    await userEvent.type(s.getByRole('textbox'), 'mm{Enter}')
    await vi.waitFor(() => expect(fetchNow).toHaveBeenCalledTimes(2))
    expect(onPick).not.toHaveBeenCalled()
  })

  it('phạm vi theo chi nhánh mà chưa chọn chi nhánh (Toàn chuỗi) → không gọi API, nhắc "Chọn chi nhánh"', async () => {
    search.mockReturnValue(ok([]))
    fetchNow.mockClear()
    const s = await render(<DocDrugSearch branchId={null} scope='branch-in-stock' onPick={() => {}} />)
    await userEvent.type(s.getByRole('textbox'), 'n{Enter}')
    await expect.element(s.getByText('Chọn chi nhánh để tìm hàng')).toBeInTheDocument()
    expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }))
    expect(fetchNow).not.toHaveBeenCalled()
  })

  it('phạm vi chain không cần chi nhánh: vẫn tìm', async () => {
    search.mockReturnValue(ok([]))
    await render(<DocDrugSearch branchId={null} scope='chain' onPick={() => {}} />)
    await userEvent.type(document.querySelector('input')!, 'n')
    await vi.waitFor(() => expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ scope: 'chain', enabled: true })))
  })
})
