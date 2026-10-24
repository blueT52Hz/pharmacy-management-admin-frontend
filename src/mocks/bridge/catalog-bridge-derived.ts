import type { Drug, DrugUnitConversion } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { illustrativeInt } from '@/lib/illustrative-values'
import { seedDqgNationalDrugs } from '@/mocks/seed/dqg-master-data'
import { seedDrugCosts } from '@/mocks/seed/drug-costs'
import { seedPriceBooks } from '@/mocks/seed/price-books'
import { buildStock, type SeedLotSpec } from '@/mocks/seed/stock'
import { store } from '@/mocks/store'

/**
 * Dữ liệu kho minh hoạ cho thuốc BE: BE chưa tích hợp kho (đợt 5) nên POS/nhập hàng/tồn kho mock cần tồn,
 * lô, giá vốn, bảng giá để còn dùng được. Sinh TẤT ĐỊNH theo id (F5 ra cùng số).
 */
function specsFor(drugs: Drug[], branchIds: string[]): SeedLotSpec[] {
  const specs: SeedLotSpec[] = []
  for (const d of drugs) {
    if (d.status !== 'active') continue
    const qty = (lot: number) =>
      Object.fromEntries(
        branchIds.map((b) => [b, illustrativeInt(`stock:${d.id}:${b}:${lot}`, 0, 6) * 50])
      )
    if (!d.trackLots) {
      specs.push({ drugId: d.id, lotNumber: '', expInDays: 0, isDefault: true, qty: qty(0) })
      continue
    }
    // 1–2 lô; lô đầu có thể cận hạn để còn thử cảnh báo hạn dùng.
    const lots = illustrativeInt(`lots:${d.id}`, 1, 2)
    for (let n = 1; n <= lots; n++) {
      specs.push({
        drugId: d.id,
        lotNumber: `${d.code}-L${n}`,
        expInDays: n === 1 ? illustrativeInt(`exp:${d.id}`, 20, 400) : illustrativeInt(`exp2:${d.id}`, 300, 700),
        qty: qty(n),
      })
    }
  }
  return specs
}

const activeBranchIds = () =>
  store.branches.filter((b) => b.status === 'ACTIVE' && !b.deletedAt).map((b) => b.id)

/** Bảng giá seed lại từ giá vốn hiện có (cầu nối kho BE cũng gọi sau khi thay `store.drugCosts`). */
export function reseedPriceBooks(): void {
  const prices = seedPriceBooks(store.drugs, store.drugUnitConversions, store.drugCosts)
  store.priceBooks = prices.books
  store.priceBookItems = prices.items
}

/**
 * Sinh lại toàn bộ dữ liệu phụ thuộc danh mục sau khi cầu nối thay thuốc/chi nhánh. Chứng từ giữ nguyên.
 * Tồn ở đây luôn là minh hoạ; khi `goods-receipt` thật, cầu nối kho (stock-bridge) ghi đè bằng tồn BE ngay
 * sau, và rơi về tồn minh hoạ này nếu nạp lỗi.
 */
export function rebuildDerivedForCatalog(): void {
  const { lots, stockLevels, stockMovements } = buildStock(specsFor(store.drugs, activeBranchIds()), 'be')
  store.lots = lots
  store.stockLevels = stockLevels
  store.stockMovements = stockMovements
  store.drugCosts = seedDrugCosts(store.drugs, store.drugUnitConversions, store.stockLevels)
  reseedPriceBooks()
  // Danh mục thuốc quốc gia mock dựng từ thuốc BE để màn DQG còn dữ liệu tra cứu; không liên kết sẵn.
  store.dqgNationalDrugs = seedDqgNationalDrugs(store.drugs.filter((d) => d.type === 'drug'))
}

let addSeq = 0

/**
 * Thuốc vừa tạo từ /products: sinh tồn + giá vốn minh hoạ cho riêng nó (không đụng dữ liệu đã có).
 * Khi `goods-receipt` thật thì KHÔNG sinh (R15): tồn thật = 0 tới khi nhập hàng.
 */
export function addDerivedForDrug(drug: Drug, conversions: DrugUnitConversion[]): void {
  if (isRealDomain('goods-receipt')) return
  const { lots, stockLevels, stockMovements } = buildStock(specsFor([drug], activeBranchIds()), `be-new${++addSeq}`)
  store.lots.push(...lots)
  store.stockLevels.push(...stockLevels)
  store.stockMovements.push(...stockMovements)
  store.drugCosts.push(...seedDrugCosts([drug], conversions, stockLevels))
}
