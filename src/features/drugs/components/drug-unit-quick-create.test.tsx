import { useEffect, useState } from 'react'
import { AxiosError, type AxiosResponse } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { DrugConversionInput, Unit } from '@/api/contract'
import { SelectDropdown } from '@/components/select-dropdown'
import { UnitMutateDialog } from '@/features/units/components/unit-mutate-dialog'
import { CREATE_UNIT_LABEL, CREATE_UNIT_VALUE } from './drug-unit-conversion-utils'
import { DrugUnitConversionEditor } from './drug-unit-conversion-editor'

const state = vi.hoisted(() => ({ canCreate: true, create: vi.fn() }))

vi.mock('@/hooks/use-can', () => ({ useCan: () => state.canCreate }))
vi.mock('@/api/hooks/use-units', () => ({
  useCreateUnit: () => ({ mutateAsync: state.create, isPending: false }),
  useUpdateUnit: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

const baseUnits: Unit[] = [
  { id: 'vien', code: 'VIEN', name: 'Viên', note: null },
  { id: 'hop', code: 'HOP', name: 'Hộp', note: null },
]
let units: Unit[] = baseUnits

/** Giống thật: tạo xong, danh sách đơn vị được làm mới trước khi chọn. */
let refreshUnits: () => void = () => {}
const createdUnit = async (u: Unit) => {
  units = [...baseUnits, u]
  refreshUnits()
  // Chờ danh sách render xong (như invalidateQueries đợi refetch) rồi mới gọi onCreated.
  await new Promise((r) => setTimeout(r, 50))
  return u
}

const conv = (unitId: string, factor: number): DrugConversionInput => ({
  unitId, factor, sellPrice: 0, allowLooseSale: true,
})

const outerSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())

function Harness() {
  const [rows, setRows] = useState([conv('vien', 1), conv('hop', 100), conv('', 0)])
  const [base, setBase] = useState('vien')
  const [creating, setCreating] = useState(false)
  const [, bump] = useState(0)
  useEffect(() => {
    refreshUnits = () => bump((n) => n + 1)
  }, [])
  return (
    <form onSubmit={outerSubmit}>
      <DrugUnitConversionEditor
        value={rows}
        onChange={setRows}
        baseUnitId={base}
        units={units}
        baseUnitSelect={
          <SelectDropdown
            isControlled
            asFormControl={false}
            defaultValue={base}
            onValueChange={(v) => (v === CREATE_UNIT_VALUE ? setCreating(true) : setBase(v))}
            items={[...units.map((u) => ({ value: u.id, label: u.name })), { value: CREATE_UNIT_VALUE, label: CREATE_UNIT_LABEL }]}
          />
        }
      />
      {creating && (
        <UnitMutateDialog open onOpenChange={(o) => !o && setCreating(false)} onCreated={(u) => setBase(u.id)} />
      )}
      <output data-testid='rows'>{rows.map((r) => r.unitId).join(',')}</output>
      <output data-testid='base'>{base}</output>
    </form>
  )
}

beforeEach(() => {
  state.canCreate = true
  units = baseUnits
  state.create.mockReset()
  outerSubmit.mockClear()
})

describe('tạo nhanh đơn vị trong ô chọn đơn vị', () => {
  it('tạo từ dòng 2 → tự chọn đơn vị mới đúng dòng, giữ thứ tự dòng', async () => {
    state.create.mockImplementation(() => createdUnit({ id: 'hop5', code: 'HOP5VI', name: 'Hộp 5 vỉ', note: null }))
    const s = await render(<Harness />)
    await userEvent.click(s.getByLabelText('Tên đơn vị lớn thứ 2'))
    await userEvent.click(s.getByRole('option', { name: '+ Tạo đơn vị mới…' }))
    await userEvent.fill(s.getByLabelText('Tên đơn vị *'), 'Hộp 5 vỉ')
    await expect.element(s.getByLabelText('Mã đơn vị *')).toHaveValue('HOP5VI')
    await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
    await vi.waitFor(() =>
      expect(state.create).toHaveBeenCalledWith({ code: 'HOP5VI', name: 'Hộp 5 vỉ', note: undefined })
    )
    await expect.element(s.getByTestId('rows')).toHaveTextContent('vien,hop,hop5')
    expect(outerSubmit).not.toHaveBeenCalled()
  })

  it('Enter trong hộp thoại không submit form ngoài', async () => {
    state.create.mockImplementation(() => createdUnit({ id: 'x', code: 'X', name: 'X', note: null }))
    const s = await render(<Harness />)
    await userEvent.click(s.getByLabelText('Tên đơn vị lớn thứ 2'))
    await userEvent.click(s.getByRole('option', { name: '+ Tạo đơn vị mới…' }))
    await userEvent.fill(s.getByLabelText('Tên đơn vị *'), 'X')
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(state.create).toHaveBeenCalled())
    await expect.element(s.getByTestId('rows')).toHaveTextContent('vien,hop,x')
    expect(outerSubmit).not.toHaveBeenCalled()
  })

  it('tạo từ ô đơn vị nhỏ nhất → chọn đơn vị mới làm đơn vị gốc', async () => {
    state.create.mockImplementation(() => createdUnit({ id: 'ml', code: 'ML', name: 'ml', note: null }))
    const s = await render(<Harness />)
    await userEvent.click(s.getByRole('combobox').first())
    await userEvent.click(s.getByRole('option', { name: '+ Tạo đơn vị mới…' }))
    await userEvent.fill(s.getByLabelText('Tên đơn vị *'), 'ml')
    await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
    await expect.element(s.getByTestId('base')).toHaveTextContent('ml')
    expect(outerSubmit).not.toHaveBeenCalled()
  })

  it('đóng hộp thoại → không đổi dòng và đơn vị gốc', async () => {
    const s = await render(<Harness />)
    await userEvent.click(s.getByLabelText('Tên đơn vị lớn thứ 2'))
    await userEvent.click(s.getByRole('option', { name: '+ Tạo đơn vị mới…' }))
    await userEvent.click(s.getByRole('button', { name: 'Đóng' }).first())
    await expect.element(s.getByTestId('rows')).toHaveTextContent('vien,hop,')
    await expect.element(s.getByTestId('base')).toHaveTextContent('vien')
    expect(state.create).not.toHaveBeenCalled()
  })

  it('tên trùng → hiện lỗi, không đổi dòng', async () => {
    state.create.mockRejectedValue(
      new AxiosError('x', '400', undefined, undefined, {
        status: 400,
        data: { code: 'DUPLICATE_CODE', message: 'Mã đơn vị đã tồn tại' },
      } as AxiosResponse)
    )
    const s = await render(<Harness />)
    await userEvent.click(s.getByLabelText('Tên đơn vị lớn thứ 2'))
    await userEvent.click(s.getByRole('option', { name: '+ Tạo đơn vị mới…' }))
    await userEvent.fill(s.getByLabelText('Tên đơn vị *'), 'Hộp')
    await userEvent.click(s.getByRole('button', { name: 'Lưu' }))
    await expect.element(s.getByText('Mã đơn vị đã được dùng (kể cả đơn vị đã xoá)')).toBeInTheDocument()
    await expect.element(s.getByTestId('rows')).toHaveTextContent('vien,hop,')
  })

  it('không có quyền unit:create → không có mục tạo và không có gợi ý', async () => {
    state.canCreate = false
    const s = await render(<Harness />)
    await userEvent.click(s.getByLabelText('Tên đơn vị lớn thứ 2'))
    await expect.element(s.getByRole('listbox')).toBeInTheDocument()
    expect(s.getByRole('option', { name: '+ Tạo đơn vị mới…' }).elements()).toHaveLength(0)
    expect(s.getByText('Cùng một thuốc có nhiều loại hộp?').elements()).toHaveLength(0)
  })
})
