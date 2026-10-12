import type { DrugCost } from '@/api/contract'
import { store } from '@/mocks/store'

export const getDrugCost = (branchId: string, drugId: string): DrugCost | undefined =>
  store.drugCosts.find((c) => c.branchId === branchId && c.drugId === drugId)

/**
 * Giá vốn bình quân gia quyền sau một lần nhập (spec §3.3).
 * qtyBefore = tồn (mọi lô) TRƯỚC khi ghi movement nhập — caller phải đọc trước.
 * Tồn trước ≤ 0 (hết hàng hoặc âm do dữ liệu cũ) → giá vốn = giá nhập, không
 * chia cho số ≤ 0.
 */
export function applyPurchaseCost(input: {
  branchId: string
  drugId: string
  qtyBefore: number
  qtyIn: number
  unitCostBase: number
  /** Chuyển kho: giữ giá nhập cuối cũ (chuyển kho không phải giá nhập). */
  keepLastPurchase?: boolean
}): void {
  const { branchId, drugId, qtyBefore, qtyIn, unitCostBase, keepLastPurchase } = input
  if (qtyIn <= 0) return
  const current = getDrugCost(branchId, drugId)
  const avg =
    current && qtyBefore > 0
      ? (qtyBefore * current.avgCost + qtyIn * unitCostBase) / (qtyBefore + qtyIn)
      : unitCostBase
  const next: DrugCost = {
    branchId,
    drugId,
    avgCost: Math.round(avg),
    lastPurchaseCost: keepLastPurchase
      ? (current?.lastPurchaseCost ?? Math.round(avg))
      : Math.round(unitCostBase),
    updatedAt: new Date().toISOString(),
  }
  if (current) Object.assign(current, next)
  else store.drugCosts.push(next)
}
