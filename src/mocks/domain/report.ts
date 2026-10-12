import type {
  ExpiringLotRow,
  InventoryReport,
  ReportRange,
  SalesReport,
} from '@/api/contract'
import { daysUntilExpiry, expiryStatus } from '@/lib/expiry'
import { resolveSellPrice } from '@/lib/pricing'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'

/**
 * Module này CHỈ ĐỌC store. Không gọi recordMovement, không gán qtyOnHand.
 */

const branchName = (id: string) => store.branches.find((b) => b.id === id)?.name ?? id
const drugName = (id: string) => store.drugs.find((d) => d.id === id)?.name ?? id

/** Khoá ngày theo giờ địa phương, dạng YYYY-MM-DD. */
export function localDateKey(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/** Mọi ngày từ `from` đến `to` (gồm cả hai đầu), dạng YYYY-MM-DD. */
export function eachDay(from: string, to: string): string[] {
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = to.split('-').map(Number)
  const end = new Date(ty, tm - 1, td)
  const out: string[] = []
  for (let d = new Date(fy, fm - 1, fd); d <= end; d.setDate(d.getDate() + 1)) {
    out.push(localDateKey(d))
  }
  return out
}

/**
 * Giá nhập gần nhất của một lô (tính cho 1 đơn vị gốc), lấy từ dòng phiếu
 * nhập ĐÃ XÁC NHẬN. Lô seed không có phiếu nhập → fallback giá bán đơn vị gốc.
 * Vì vậy giá trị tồn luôn là ƯỚC TÍNH, UI phải nói rõ.
 *
 * unitCost trên dòng phiếu tính theo đơn vị nhập (hộp...), nên chia theo
 * lineAmount / qtyInBase để ra giá một đơn vị gốc.
 */
export function lotUnitCost(lotId: string, drugId: string, branchId: string): number {
  const lot = store.lots.find((l) => l.id === lotId)
  // Lô mặc định (hàng không lô) không khớp được dòng phiếu theo lotNumber → dùng giá vốn bình quân.
  if (lot?.isDefault) {
    const avg = getDrugCost(branchId, drugId)?.avgCost
    if (avg !== undefined) return avg
  }
  if (lot) {
    let best: { date: string; code: string; cost: number } | null = null
    for (const line of store.goodsReceiptLines) {
      if (line.drugId !== drugId || line.lotNumber !== lot.lotNumber) continue
      const receipt = store.goodsReceipts.find((r) => r.id === line.receiptId)
      if (!receipt || receipt.status !== 'confirmed' || line.qtyInBase <= 0) continue
      const newer =
        !best ||
        receipt.receiptDate > best.date ||
        (receipt.receiptDate === best.date && receipt.code > best.code)
      if (newer) {
        best = {
          date: receipt.receiptDate,
          code: receipt.code,
          cost: line.lineAmount / line.qtyInBase,
        }
      }
    }
    if (best) return best.cost
  }

  const drug = store.drugs.find((d) => d.id === drugId)
  if (!drug) return 0
  const convs = store.drugUnitConversions.filter((c) => c.drugId === drugId)
  return resolveSellPrice(convs, drug.baseUnitId) ?? 0
}

export function buildSalesReport(range: ReportRange, branchIds: string[]): SalesReport {
  // Chỉ hoá đơn completed: voided đã trả hàng, nháp chưa bán.
  const orders = store.salesOrders.filter((o) => {
    if (o.status !== 'completed' || !branchIds.includes(o.branchId)) return false
    const day = localDateKey(new Date(o.soldAt))
    return day >= range.from && day <= range.to
  })

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0)

  // Điền đủ mọi ngày, kể cả ngày 0 đồng — biểu đồ nhảy ngày đọc sai xu hướng.
  const dailyMap = new Map(
    eachDay(range.from, range.to).map((d) => [d, { revenue: 0, orders: 0 }])
  )
  for (const o of orders) {
    const slot = dailyMap.get(localDateKey(new Date(o.soldAt)))
    if (slot) {
      slot.revenue += o.total
      slot.orders += 1
    }
  }

  const byBranch = branchIds.map((id) => {
    const mine = orders.filter((o) => o.branchId === id)
    return {
      branchId: id,
      branchName: branchName(id),
      revenue: mine.reduce((s, o) => s + o.total, 0),
      orderCount: mine.length,
    }
  })

  const orderIds = new Set(orders.map((o) => o.id))
  const byDrug = new Map<string, { qtyInBase: number; revenue: number }>()
  for (const line of store.salesOrderLines) {
    if (!orderIds.has(line.orderId)) continue
    const cur = byDrug.get(line.drugId) ?? { qtyInBase: 0, revenue: 0 }
    cur.qtyInBase += line.qtyInBase
    cur.revenue += line.lineAmount
    byDrug.set(line.drugId, cur)
  }
  const topDrugs = [...byDrug.entries()]
    .map(([drugId, v]) => ({ drugId, drugName: drugName(drugId), ...v }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10)

  return {
    totalRevenue,
    orderCount: orders.length,
    avgOrderValue: orders.length ? Math.round(totalRevenue / orders.length) : 0,
    daily: [...dailyMap.entries()].map(([date, v]) => ({ date, ...v })),
    byBranch,
    topDrugs,
  }
}

/**
 * Mỗi "lô" ở đây là một cặp (lô, chi nhánh) còn tồn > 0, để tổng theo
 * chi nhánh cộng lại khớp tổng toàn bộ.
 */
export function buildInventoryReport(branchIds: string[]): InventoryReport {
  const levels = store.stockLevels.filter(
    (s) => branchIds.includes(s.branchId) && s.qtyOnHand > 0
  )
  const valueOf = (s: (typeof levels)[number]) =>
    s.qtyOnHand * lotUnitCost(s.lotId, s.drugId, s.branchId)

  const expirySummary = { expired: 0, critical: 0, warning: 0, info: 0, ok: 0 }
  for (const s of levels) {
    const lot = store.lots.find((l) => l.id === s.lotId)
    if (lot) expirySummary[expiryStatus(lot.expDate)] += 1
  }

  // Hàng đi đường: đã trừ kho gửi, chưa cộng kho nhận. Không thuộc kho nào
  // nhưng vẫn là tài sản — thiếu nó thì tổng tồn của chuỗi hụt.
  const inTransitIds = new Set(
    store.stockTransfers
      .filter(
        (t) =>
          t.status === 'in_transit' &&
          (branchIds.includes(t.fromBranchId) || branchIds.includes(t.toBranchId))
      )
      .map((t) => t.id)
  )
  const inTransitQty = store.stockTransferLines
    .filter((l) => inTransitIds.has(l.transferId))
    .reduce((s, l) => s + l.qtyInBase, 0)

  return {
    lotCount: levels.length,
    drugCount: new Set(levels.map((s) => s.drugId)).size,
    estimatedValue: Math.round(levels.reduce((s, l) => s + valueOf(l), 0)),
    inTransitQty,
    byBranch: branchIds.map((id) => {
      const mine = levels.filter((s) => s.branchId === id)
      return {
        branchId: id,
        branchName: branchName(id),
        lotCount: mine.length,
        estimatedValue: Math.round(mine.reduce((s, l) => s + valueOf(l), 0)),
      }
    }),
    expirySummary,
  }
}

/** Mọi (lô, chi nhánh) có tồn mà hạn <= `days` ngày, gồm cả lô đã quá hạn. */
export function buildExpiringLots(branchIds: string[], days: number): ExpiringLotRow[] {
  const rows: ExpiringLotRow[] = []
  for (const s of store.stockLevels) {
    if (!branchIds.includes(s.branchId) || s.qtyOnHand <= 0) continue
    const lot = store.lots.find((l) => l.id === s.lotId)
    if (!lot) continue
    const daysLeft = daysUntilExpiry(lot.expDate)
    if (daysLeft > days) continue
    rows.push({
      branchId: s.branchId,
      branchName: branchName(s.branchId),
      drugId: s.drugId,
      drugName: drugName(s.drugId),
      lotNumber: lot.lotNumber,
      expDate: lot.expDate,
      daysLeft,
      qtyOnHand: s.qtyOnHand,
      estimatedValue: Math.round(s.qtyOnHand * lotUnitCost(s.lotId, s.drugId, s.branchId)),
    })
  }
  return rows.sort((a, b) => a.daysLeft - b.daysLeft)
}
