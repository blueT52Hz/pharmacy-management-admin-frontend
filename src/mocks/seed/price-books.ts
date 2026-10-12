import type { Drug, DrugCost, DrugUnitConversion, PriceBook, PriceBookItem } from '@/api/contract'

const CREATED_AT = '2026-10-01T08:00:00.000Z'

/**
 * 2 bảng demo:
 * - "Giá sỉ": giá vốn CN01 + 10%, toàn hệ thống, chỉ bán hàng có trong bảng (block), 10 thuốc đầu (mọi đơn vị).
 * - "Khuyến mãi tháng 10": chỉ CN01 (b1), 01–31/10/2026, cảnh báo khi bán hàng ngoài bảng, 5 thuốc giảm 8%.
 * Nhận dữ liệu đã seed (cùng kiểu seedDrugCosts) — không import store để tránh vòng import.
 */
export function seedPriceBooks(
  allDrugs: Drug[],
  conversions: DrugUnitConversion[],
  drugCosts: DrugCost[]
): { books: Omit<PriceBook, 'itemCount'>[]; items: PriceBookItem[] } {
  const books: Omit<PriceBook, 'itemCount'>[] = [
    {
      id: 'pb-si', name: 'Giá sỉ', startAt: '2026-01-01T00:00:00.000Z', endAt: '2027-12-31T16:59:59.000Z',
      status: 'active', branchIds: [], userIds: [], outOfBookPolicy: 'block',
      formula: { base: 'avgCost', op: '+', amount: 10, unit: '%' }, createdAt: CREATED_AT,
    },
    {
      id: 'pb-km10', name: 'Khuyến mãi tháng 10', startAt: '2026-09-30T17:00:00.000Z', endAt: '2026-10-31T16:59:59.000Z',
      status: 'active', branchIds: ['b1'], userIds: [], outOfBookPolicy: 'warn', createdAt: CREATED_AT,
    },
  ]
  const drugs = allDrugs.filter((d) => d.type === 'drug' && d.status === 'active')
  const convsOf = (drugId: string) => conversions.filter((c) => c.drugId === drugId)
  const items: PriceBookItem[] = []
  for (const d of drugs.slice(0, 10)) {
    const cost = drugCosts.find((c) => c.branchId === 'b1' && c.drugId === d.id)?.avgCost ?? 0
    for (const c of convsOf(d.id)) {
      items.push({ priceBookId: 'pb-si', drugId: d.id, unitId: c.unitId, price: Math.round(cost * c.factor * 1.1) })
    }
  }
  for (const d of drugs.slice(10, 15)) {
    const base = convsOf(d.id).find((c) => c.unitId === d.baseUnitId)
    if (base) {
      items.push({ priceBookId: 'pb-km10', drugId: d.id, unitId: base.unitId, price: Math.round((base.sellPrice * 0.92) / 100) * 100 })
    }
  }
  return { books, items }
}
