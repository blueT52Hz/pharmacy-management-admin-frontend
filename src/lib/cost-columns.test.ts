import type { ColumnDef } from '@tanstack/react-table'
import { describe, expect, it } from 'vitest'
import { withoutCostColumns } from './cost-columns'

type Row = { code: string; totalAmount: number }
const cols: ColumnDef<Row>[] = [
  { id: 'select' },
  { accessorKey: 'code' },
  { accessorKey: 'totalAmount' },
]

describe('withoutCostColumns', () => {
  it('có quyền xem giá: giữ nguyên', () => {
    expect(withoutCostColumns(cols, true, ['totalAmount'])).toBe(cols)
  })
  it('không có quyền: bỏ cột tiền, giữ cột khác', () => {
    const out = withoutCostColumns(cols, false, ['totalAmount'])
    expect(out.map((c) => ('accessorKey' in c ? c.accessorKey : c.id))).toEqual(
      ['select', 'code']
    )
  })
})
