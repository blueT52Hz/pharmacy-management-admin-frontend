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

/** Giá vốn bình quân / đơn vị cơ bản của thuốc tại chi nhánh (0 khi chưa có). */
const unitCostOf = (branchId: string, drugId: string) =>
  store.drugCosts.find((x) => x.branchId === branchId && x.drugId === drugId)?.avgCost ?? 0

/**
 * Số tổng hợp cho danh sách. Dòng chưa đếm không tính vào thực tế lẫn chênh lệch.
 * Giá trị lệch = SL lệch × giá vốn bình quân chi nhánh (KiotViet: Tổng giá trị lệch/tăng/giảm).
 */
export function countTotals(lines: StockCountLine[], branchId: string): StockCountTotals {
  const t: StockCountTotals = {
    lineCount: lines.length, totalCounted: 0, totalDiff: 0, diffUp: 0, diffDown: 0,
    totalDiffValue: 0, diffUpValue: 0, diffDownValue: 0,
  }
  for (const l of lines) {
    if (l.countedQty === null) continue
    t.totalCounted += l.countedQty
    const d = l.countedQty - l.systemQty
    if (d === 0) continue
    const value = d * unitCostOf(branchId, l.drugId)
    t.totalDiff += d
    t.totalDiffValue += value
    if (d > 0) {
      t.diffUp += d
      t.diffUpValue += value
    } else {
      t.diffDown -= d
      t.diffDownValue -= value
    }
  }
  return t
}

const userName = (id?: string) =>
  id ? (store.users.find((u) => u.id === id)?.fullName ?? id) : undefined

export function toCountSummary(c: StockCount): StockCountSummary {
  return {
    ...c,
    ...countTotals(linesOfCount(c.id), c.branchId),
    createdByName: userName(c.createdBy) ?? '-',
    completedByName: userName(c.completedBy),
  }
}

/** Chi tiết phiếu: ghép tên thuốc, đơn vị, số lô, HSD, giá vốn vào từng dòng. */
export function toCountDetail(c: StockCount): StockCountDetail {
  const lines = linesOfCount(c.id).map((l) => {
    const drug = store.drugs.find((d) => d.id === l.drugId)
    const lot = store.lots.find((x) => x.id === l.lotId)
    const unit = store.units.find((u) => u.id === drug?.baseUnitId)
    return {
      ...l,
      drugCode: drug?.code ?? '',
      drugName: drug?.name ?? '-',
      unitName: unit?.name ?? '',
      lotNumber: lot?.lotNumber ?? '-',
      expDate: lot?.expDate ?? '',
      unitCost: unitCostOf(c.branchId, l.drugId),
    }
  })
  return { ...toCountSummary(c), lines }
}
