import { describe, expect, it } from 'vitest'
import {
  beMovementSummarySchema,
  toFeMovementSummary,
} from './be-stock-report-adapter'

const row = {
  productId: 'p1',
  productCode: 'SP01',
  productName: 'Paracetamol',
  baseUnitName: 'Viên',
  opening: 10,
  inQuantity: 5,
  outQuantity: 3,
  closing: 12,
  openingValue: 1000,
  inValue: 500,
  outValue: 300,
  closingValue: 1200,
  importQty: 5,
  saleQty: -3,
  transferInQty: 0,
  transferOutQty: 0,
  adjustQty: 0,
  disposeQty: 0,
  returnInQty: 0,
  returnOutQty: 0,
}

describe('toFeMovementSummary', () => {
  it('đổi byBranch BE (inQuantity/outQuantity) sang inQty/outQty; giá trị null (K8) → 0', () => {
    const raw = {
      branchId: null,
      fromDate: '2026-10-01',
      toDate: '2026-10-31',
      rows: [row],
      byBranch: [
        {
          branchId: 'b1',
          branchCode: 'CN01',
          branchName: 'Chi nhánh 1',
          opening: 10,
          inQuantity: 5,
          outQuantity: 3,
          closing: 12,
          openingValue: null,
          inValue: null,
          outValue: null,
          closingValue: null,
        },
      ],
    }
    const fe = toFeMovementSummary(beMovementSummarySchema.parse(raw))
    expect(fe.branchId).toBeNull()
    expect(fe.rows[0]).toMatchObject({ drugId: 'p1', inQty: 5, outQty: 3 })
    expect(fe.byBranch).toEqual([
      {
        branchId: 'b1',
        branchCode: 'CN01',
        branchName: 'Chi nhánh 1',
        opening: 10,
        inQty: 5,
        outQty: 3,
        closing: 12,
        openingValue: 0,
        inValue: 0,
        outValue: 0,
        closingValue: 0,
      },
    ])
  })

  it('BE chưa trả byBranch → mảng rỗng', () => {
    const fe = toFeMovementSummary(
      beMovementSummarySchema.parse({
        branchId: 'b1',
        fromDate: '2026-10-01',
        toDate: '2026-10-31',
        rows: [],
      })
    )
    expect(fe.byBranch).toEqual([])
  })
})
