import { describe, expect, it } from 'vitest'
import type { StockRow } from '@/api/contract'
import { allocateFefo, splitOverflow, type EditorLine } from './use-transfer-editor'

const row = (lotId: string, expDate: string, qtyOnHand: number) =>
  ({ drugId: 'd1', drugCode: 'SP1', drugName: 'Thuốc', baseUnitName: 'Viên', qtyOnHand, lot: { id: lotId, lotNumber: lotId, expDate } }) as unknown as StockRow
const rows = [row('A', '2099-01-01', 10), row('B', '2099-06-01', 5)]

describe('điều chuyển: FEFO + tách lô', () => {
  it('thêm hàng lấy lô hết hạn trước, vượt tồn thì tách sang lô sau', () => {
    expect(allocateFefo([], rows, 'd1', 12).lines).toEqual([
      { drugId: 'd1', lotId: 'A', qty: 10 },
      { drugId: 'd1', lotId: 'B', qty: 2 },
    ])
  })
  it('gõ SL vượt tồn lô thì dòng giữ tồn, phần dư sang lô khác', () => {
    const lines: EditorLine[] = [{ drugId: 'd1', lotId: 'A', qty: 14 }]
    expect(splitOverflow(lines, rows, 0)).toEqual([
      { drugId: 'd1', lotId: 'A', qty: 10 },
      { drugId: 'd1', lotId: 'B', qty: 4 },
    ])
  })
  it('hết lô vẫn dư thì dồn dòng cuối (vượt tồn, để tô đỏ)', () => {
    const out = splitOverflow([{ drugId: 'd1', lotId: 'A', qty: 20 }], rows, 0)
    expect(out).toEqual([
      { drugId: 'd1', lotId: 'A', qty: 10 },
      { drugId: 'd1', lotId: 'B', qty: 10 },
    ])
  })
})
