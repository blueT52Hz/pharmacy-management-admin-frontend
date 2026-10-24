import { z } from 'zod'
import type { StockMovement } from '@/api/contract'
import { beStockMovementSchema } from '@/api/adapters/be-stock-adapter'
import { api } from '@/api/client'
import { store } from '@/mocks/store'
import { resolveLot } from './stock-bridge-replay'

/** Khớp kỳ lấy mẫu của `drug-stockout-forecast` (30 ngày). */
const WINDOW_DAYS = 30
const PAGE_LIMIT = 100
const MAX_PAGES = 50
const pageSchema = z.object({ items: z.array(beStockMovementSchema), nextCursor: z.string().nullish() })

/** YYYY-MM-DD theo giờ máy (VN) — BE lọc `fromDate` theo ngày giờ VN. */
function localDate(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function fetchType(type: 'SALE' | 'RETURN_IN', fromDate: string, isAbandoned: () => boolean) {
  const rows: z.infer<typeof beStockMovementSchema>[] = []
  let cursor: string | undefined
  for (let page = 0; page < MAX_PAGES && !isAbandoned(); page++) {
    const res = pageSchema.parse(
      (await api.get('/stock/movements', { params: { type, fromDate, cursor, limit: PAGE_LIMIT } })).data
    )
    rows.push(...res.items)
    if (!res.nextCursor) break
    cursor = res.nextCursor
  }
  return rows
}

/**
 * Bán/khách trả 30 ngày gần nhất từ sổ kho BE → `store.stockMovements`, để cột "Dự kiến hết hàng" (tốc độ bán ròng)
 * tính trên số bán thật. Chạy SAU `loadBeStockIntoStore` (nó thay toàn bộ movements bằng bút toán nhập). Lô của
 * dòng bán có thể đã hết hàng (không có trong store) → tạo lô rỗng theo số lô/hạn BE.
 */
export async function loadBeRecentSalesIntoStore(isAbandoned: () => boolean = () => false): Promise<void> {
  const fromDate = localDate(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000)
  const [sales, returns] = await Promise.all([
    fetchType('SALE', fromDate, isAbandoned),
    fetchType('RETURN_IN', fromDate, isAbandoned),
  ])
  if (isAbandoned()) return
  const drugIds = new Set(store.drugs.map((d) => d.id))
  const out: StockMovement[] = []
  for (const m of [...sales, ...returns]) {
    if (!drugIds.has(m.product.id) || !m.batch.expiryDate) continue
    const lot = resolveLot(m.product.id, m.batch.batchNumber, null, m.batch.expiryDate)
    if (!lot) continue
    out.push({
      id: `mv-be-${m.id}`, branchId: m.branch.id, drugId: m.product.id, lotId: lot.id,
      type: m.type === 'SALE' ? 'sale' : 'return', qtyDelta: m.quantity,
      refType: 'be-stock', refId: m.refId, occurredAt: m.createdAt, createdBy: m.createdByUser?.id ?? 'be-unknown',
    })
  }
  store.stockMovements.push(...out)
}
