import { useMemo, useState } from 'react'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import type { GroupedPriceRow, PriceRow } from '@/api/contract'
import { flattenGroups } from '../group-price-rows'
import { buildPriceColumns, GroupControlsContext } from './price-book-columns'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const unit = (unitId: string, unitName: string, factor: number, generalPrice: number): PriceRow => ({
  drugId: 'a', unitId, code: 'SP001', name: 'Paracetamol', unitName, factor, generalPrice,
})
const multi: GroupedPriceRow = {
  drugId: 'a', code: 'SP001', name: 'Paracetamol',
  units: [unit('hop', 'Hộp', 100, 90000), unit('vien', 'Viên', 1, 1000)],
}
const single: GroupedPriceRow = {
  drugId: 'b', code: 'SP002', name: 'Vitamin C', units: [{ ...unit('goi', 'Gói', 1, 2500), drugId: 'b', code: 'SP002', name: 'Vitamin C' }],
}

function Harness({ onCommit }: { onCommit: (row: PriceRow, price: number) => Promise<void> }) {
  const [expanded, setExpanded] = useState(new Set<string>())
  const columns = useMemo(() => buildPriceColumns(onCommit), [onCommit])
  const rows = useMemo(() => flattenGroups([multi, single], expanded), [expanded])
  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel() })
  const toggleExpansion = (id: string) => setExpanded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <GroupControlsContext.Provider value={{ expanded, toggleExpansion }}>
      <table>
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>{hg.headers.map((h) => <th key={h.id}>{flexRender(h.column.columnDef.header, h.getContext())}</th>)}</tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id}>{r.getVisibleCells().map((c) => <td key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </GroupControlsContext.Provider>
  )
}

describe('cột Thiết lập giá', () => {
  it('chỉ có 4 cột: Mã hàng, Tên hàng, ĐVT, Giá chung', async () => {
    await render(<Harness onCommit={vi.fn()} />)
    const heads = [...document.querySelectorAll('th')].map((e) => e.textContent)
    expect(heads).toEqual(['Mã hàng', 'Tên hàng', 'ĐVT', 'Giá chung'])
  })

  it('dòng cha là đơn vị nhỏ nhất; bấm mở rộng mới thấy đơn vị khác', async () => {
    await render(<Harness onCommit={vi.fn()} />)
    await expect.element(page.getByText('Viên', { exact: true })).toBeInTheDocument()
    expect(page.getByText('Hộp', { exact: true }).elements()).toHaveLength(0)
    expect(page.getByRole('textbox', { name: 'Giá' }).elements()).toHaveLength(2)
    await userEvent.click(page.getByRole('button', { name: /Paracetamol/ }))
    await expect.element(page.getByText('↳ Hộp')).toBeInTheDocument()
    expect(page.getByRole('textbox', { name: 'Giá' }).elements()).toHaveLength(3)
  })

  it('sửa ô Giá chung rồi Enter gọi onCommit(dòng, giá mới)', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined)
    await render(<Harness onCommit={onCommit} />)
    const input = page.getByRole('textbox', { name: 'Giá' }).first()
    await expect.element(input).toHaveValue('1.000')
    await userEvent.click(input)
    await userEvent.keyboard('{Control>}a{/Control}1500{Enter}')
    expect(onCommit).toHaveBeenCalledWith(expect.objectContaining({ drugId: 'a', unitId: 'vien' }), 1500)
  })
})
