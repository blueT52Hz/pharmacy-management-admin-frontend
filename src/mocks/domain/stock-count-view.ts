import type {
  StockCount,
  StockCountDetail,
  StockCountLine,
  StockCountSummary,
  StockCountTotals,
} from '@/api/contract'
import { store } from '@/mocks/store'

/** Dòng của một phiếu (tham chiếu thẳng vào store — sửa là sửa store). */
export const linesOfCount = (countId: string) =>
  store.stockCountLines.filter((l) => l.countId === countId)

/** Số tổng hợp cho danh sách. Dòng chưa đếm không tính vào thực tế lẫn chênh lệch. */
export function countTotals(lines: StockCountLine[]): StockCountTotals {
  const t: StockCountTotals = { lineCount: lines.length, totalCounted: 0, totalDiff: 0, diffUp: 0, diffDown: 0 }
  for (const l of lines) {
    if (l.countedQty === null) continue
    t.totalCounted += l.countedQty
    const d = l.countedQty - l.systemQty
    t.totalDiff += d
    if (d > 0) t.diffUp += d
    else t.diffDown -= d
  }
  return t
}

const userName = (id?: string) =>
  id ? (store.users.find((u) => u.id === id)?.fullName ?? id) : undefined

export function toCountSummary(c: StockCount): StockCountSummary {
  return { ...c, ...countTotals(linesOfCount(c.id)), createdByName: userName(c.createdBy) ?? '—' }
}

/** Chi tiết phiếu: ghép tên thuốc, đơn vị, số lô, HSD, giá vốn vào từng dòng. */
export function toCountDetail(c: StockCount): StockCountDetail {
  const lines = linesOfCount(c.id).map((l) => {
    const drug = store.drugs.find((d) => d.id === l.drugId)
    const lot = store.lots.find((x) => x.id === l.lotId)
    const unit = store.units.find((u) => u.id === drug?.baseUnitId)
    const cost = store.drugCosts.find((x) => x.branchId === c.branchId && x.drugId === l.drugId)
    return {
      ...l,
      drugCode: drug?.code ?? '',
      drugName: drug?.name ?? '—',
      unitName: unit?.name ?? '',
      lotNumber: lot?.lotNumber ?? '—',
      expDate: lot?.expDate ?? '',
      unitCost: cost?.avgCost ?? 0,
    }
  })
  return { ...toCountSummary(c), completedByName: userName(c.completedBy), lines }
}
