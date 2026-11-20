import { z } from 'zod'
import type { DrugCost, Lot, StockLevel, StockMovement } from '@/api/contract'
import { fetchAllBePages } from '@/api/hooks/be-fetch-all-pages'
import { store } from '@/mocks/store'
import { reseedPriceBooks } from './catalog-bridge-derived'
import { bridgeMfgDate, defaultLotOf, isBridgeNoLot, toDateOnly } from './stock-bridge-lot'

/**
 * Cầu nối kho (đợt 4, khi `goods-receipt` thật): nạp tồn/lô BE (`/stock/batches`) vào store mock để POS, tồn
 * kho, nhập hàng mock thấy hàng thật thay cho tồn minh hoạ. Sau đó confirm/cancel phiếu được replay delta
 * (stock-bridge-replay) nên thao tác mock trong phiên không bị nạp lại đè.
 */
const beStockBatchSchema = z.object({
  id: z.string(),
  batchNumber: z.string(),
  manufacturingDate: z.string().nullish(),
  expiryDate: z.string(),
  availableQuantity: z.coerce.number(),
  // null (người xem không có quyền xem giá nhập, K8) → 0; màn hiện giá vốn ẩn cột với người này (useCanSeeCost).
  importPrice: z.coerce.number(),
  status: z.string(),
  createdAt: z.string(),
  branch: z.object({ id: z.string() }),
  product: z.object({ id: z.string() }),
  // Lô sinh từ điều chuyển/kiểm kho có thể không có NCC.
  supplier: z.object({ id: z.string() }).nullish(),
})

/** Ghi nhận "hàng này từng nhập từ NCC này" (bỏ trùng) — dùng cho lọc Nhà cung cấp ở /products. */
export function linkDrugSupplier(drugId: string, supplierId: string): void {
  if (store.drugSupplierLinks.some((l) => l.drugId === drugId && l.supplierId === supplierId)) return
  store.drugSupplierLinks.push({ drugId, supplierId })
}

/**
 * Thay `store.lots/stockLevels/stockMovements/drugCosts` bằng tồn BE rồi seed lại bảng giá từ giá vốn.
 * Chỉ lô AVAILABLE có tồn khả dụng > 0 (BLOCKED/RECALLED để đợt 5); lô của thuốc không có trong store bị bỏ.
 * Nạp cả lô đã hết (`inStockOnly: false`) chỉ để lấy liên kết hàng–NCC: hàng nhập rồi bán hết vẫn tính là
 * "từng nhập từ NCC". Lỗi → ném lên, caller giữ tồn minh hoạ + bật cờ toast.
 */
export async function loadBeStockIntoStore(isAbandoned: () => boolean = () => false): Promise<void> {
  const rows = await fetchAllBePages('/stock/batches', beStockBatchSchema, { inStockOnly: false })
  if (isAbandoned()) return // quá hạn: bỏ kết quả muộn (giữ tồn minh hoạ + thao tác mock), không ghi đè store
  const drugIds = new Set(store.drugs.map((d) => d.id))
  const links = new Map<string, { drugId: string; supplierId: string }>() // khoá `${drugId}|${supplierId}`
  for (const row of rows) {
    if (!row.supplier || !drugIds.has(row.product.id)) continue
    links.set(`${row.product.id}|${row.supplier.id}`, { drugId: row.product.id, supplierId: row.supplier.id })
  }
  store.drugSupplierLinks = [...links.values()]
  const lots = new Map<string, Lot>() // khoá `${drugId}|${lotNumber}` — lô thuộc thuốc, dùng chung các chi nhánh
  const levels = new Map<string, StockLevel>() // khoá `${branchId}|${lotId}`
  const movements: StockMovement[] = []
  const costAcc = new Map<string, { qty: number; value: number; lastAt: string; last: number; branchId: string; drugId: string }>()

  // Cũ trước: "giá nhập cuối" lấy lô createdAt mới nhất.
  for (const row of [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const qty = Math.trunc(row.availableQuantity)
    const drugId = row.product.id
    if (row.status !== 'AVAILABLE' || qty <= 0 || !drugIds.has(drugId)) continue
    const exp = toDateOnly(row.expiryDate)
    const noLot = isBridgeNoLot(row.batchNumber)
    const key = `${drugId}|${row.batchNumber}`
    let lot = lots.get(key)
    if (!lot) {
      const id = `lot-be-${lots.size + 1}`
      lot = noLot
        ? defaultLotOf(id, drugId)
        : { id, drugId, lotNumber: row.batchNumber, mfgDate: bridgeMfgDate(row.manufacturingDate, exp), expDate: exp, isDefault: false }
      lots.set(key, lot)
    } else if (!noLot && lot.expDate !== exp) {
      console.warn(`[stock-bridge] lô ${row.batchNumber} (${drugId}) lệch hạn giữa chi nhánh, bỏ ${row.id}`)
      continue
    }
    const levelKey = `${row.branch.id}|${lot.id}`
    const level = levels.get(levelKey)
    if (level) level.qtyOnHand += qty
    else levels.set(levelKey, { branchId: row.branch.id, lotId: lot.id, drugId, qtyOnHand: qty })
    movements.push({
      id: `mv-be-${movements.length + 1}`, branchId: row.branch.id, drugId, lotId: lot.id, type: 'receipt',
      qtyDelta: qty, refType: 'be-stock', refId: row.id, occurredAt: row.createdAt, createdBy: 'be-unknown',
    })
    const ck = `${row.branch.id}|${drugId}`
    const acc = costAcc.get(ck) ?? { qty: 0, value: 0, lastAt: '', last: 0, branchId: row.branch.id, drugId }
    acc.qty += qty
    acc.value += qty * row.importPrice
    if (row.createdAt >= acc.lastAt) { acc.lastAt = row.createdAt; acc.last = row.importPrice }
    costAcc.set(ck, acc)
  }

  const now = new Date().toISOString()
  const costs: DrugCost[] = [...costAcc.values()].map((a) => ({
    branchId: a.branchId, drugId: a.drugId, avgCost: Math.round(a.value / a.qty), lastPurchaseCost: Math.round(a.last), updatedAt: now,
  }))
  store.lots = [...lots.values()]
  store.stockLevels = [...levels.values()]
  store.stockMovements = movements
  store.drugCosts = costs
  reseedPriceBooks()
}
