import type { Drug, DrugCost, DrugUnitConversion, StockLevel } from '@/api/contract'

/**
 * Giá vốn mẫu = 70% giá bán đơn vị gốc, cho mọi (chi nhánh, hàng) đang có tồn.
 * Không có phiếu nhập seed nên không suy được giá nhập thật.
 */
export function seedDrugCosts(
  drugs: Drug[],
  convs: DrugUnitConversion[],
  levels: StockLevel[]
): DrugCost[] {
  const out = new Map<string, DrugCost>()
  for (const l of levels) {
    const key = `${l.branchId}|${l.drugId}`
    if (out.has(key)) continue
    const drug = drugs.find((d) => d.id === l.drugId)
    const base = convs.find((c) => c.drugId === l.drugId && c.unitId === drug?.baseUnitId)
    const cost = Math.round((base?.sellPrice ?? 0) * 0.7)
    out.set(key, {
      branchId: l.branchId,
      drugId: l.drugId,
      avgCost: cost,
      lastPurchaseCost: cost,
      updatedAt: new Date().toISOString(),
    })
  }
  return [...out.values()]
}
