import type { BatchStatus, PurchaseReturnLineView, ReturnableReceipt, StockRow } from '@/api/contract'
import { isDefaultLotNumber } from '@/lib/default-lot'
import { toQty, usableLots } from '@/components/stock-doc/stock-doc-lot-groups'

/**
 * Một lô trong phiếu trả. `key` = khoá ô SL: id dòng phiếu nhập (trả theo phiếu — cùng lô có thể 2 dòng)
 * hoặc id lô (trả nhanh). `max` = còn trả được / tồn; null = chỉ xem.
 */
export type ReturnLot = {
  key: string
  lotId: string
  goodsReceiptLineId?: string
  lotNumber: string
  expDate: string
  max: number | null
  qty: number
  over: boolean
  /** BE: trạng thái lô khi ≠ AVAILABLE (lô khoá/thu hồi vẫn trả NCC được) — hiện badge. */
  blockStatus?: BatchStatus
}
export type ReturnGroup = {
  drugId: string
  drugCode: string
  drugName: string
  unitName: string
  noLot: boolean
  lots: ReturnLot[]
  total: number
  unitCost: number
  returnPrice: number
  value: number
  over: boolean
}

type Base = Omit<ReturnGroup, 'lots' | 'total' | 'returnPrice' | 'value' | 'over'> & { lots: Omit<ReturnLot, 'qty' | 'over'>[] }

/** Điền SL + giá; đỏ khi ô > max HOẶC tổng các ô cùng lô > tồn lô (trả theo phiếu, 2 dòng cùng lô). */
function finish(bases: Base[], qty: Record<string, string>, prices: Record<string, string>, lotStock: Record<string, number>): ReturnGroup[] {
  const byLot: Record<string, number> = {}
  for (const b of bases) for (const l of b.lots) byLot[l.lotId] = (byLot[l.lotId] ?? 0) + toQty(qty[l.key])
  return bases.map((b) => {
    const lots = b.lots.map((l) => {
      const q = toQty(qty[l.key])
      const lotOver = lotStock[l.lotId] !== undefined && byLot[l.lotId] > lotStock[l.lotId]
      return { ...l, qty: q, over: l.max !== null && (q > l.max || (q > 0 && lotOver)) }
    })
    const total = lots.reduce((s, l) => s + l.qty, 0)
    const returnPrice = prices[b.drugId] !== undefined ? toQty(prices[b.drugId]) : b.unitCost
    return { ...b, lots, total, returnPrice, value: total * returnPrice, over: lots.some((l) => l.over) }
  })
}

/** Gom theo thuốc, giữ thứ tự xuất hiện. */
function groupBy<T extends { drugId: string }>(xs: T[]): T[][] {
  const map = new Map<string, T[]>()
  for (const x of xs) map.set(x.drugId, [...(map.get(x.drugId) ?? []), x])
  return [...map.values()]
}

/** Chỉ xem: đúng các dòng đã lưu. */
export function groupsFromSaved(lines: PurchaseReturnLineView[], prices: Record<string, string>, qty: Record<string, string>): ReturnGroup[] {
  const bases: Base[] = groupBy(lines).map((ls) => ({
    drugId: ls[0].drugId, drugCode: ls[0].drugCode, drugName: ls[0].drugName, unitName: ls[0].unitName,
    noLot: ls.length === 1 && isDefaultLotNumber(ls[0].lotNumber), unitCost: ls[0].unitCost,
    lots: ls.map((l) => ({
      key: l.goodsReceiptLineId ?? l.lotId, lotId: l.lotId, goodsReceiptLineId: l.goodsReceiptLineId,
      lotNumber: l.lotNumber, expDate: l.expDate, max: null,
    })),
  }))
  return finish(bases, qty, prices, {})
}

/** Trả theo phiếu nhập: mọi dòng lô của phiếu gốc, max = còn trả được. */
export function groupsFromReceipt(r: ReturnableReceipt, qty: Record<string, string>, prices: Record<string, string>): ReturnGroup[] {
  const lotStock: Record<string, number> = {}
  for (const l of r.lines) lotStock[l.lotId] = l.lotStock
  const bases: Base[] = groupBy(r.lines).map((ls) => ({
    drugId: ls[0].drugId, drugCode: ls[0].drugCode, drugName: ls[0].drugName, unitName: ls[0].unitName,
    noLot: ls.length === 1 && isDefaultLotNumber(ls[0].lotNumber), unitCost: ls[0].unitCost,
    lots: ls.map((l) => ({
      key: l.goodsReceiptLineId, lotId: l.lotId, goodsReceiptLineId: l.goodsReceiptLineId,
      lotNumber: l.lotNumber, expDate: l.expDate, max: l.maxReturnable,
    })),
  }))
  return finish(bases, qty, prices, lotStock)
}

/** Trả nhanh: thuốc đã thêm × lô còn tồn (kể cả hết hạn — hàng hết hạn hay trả NCC) + lô đã lưu nay hết tồn. */
export function groupsFromStock(args: {
  drugIds: string[]
  saved: PurchaseReturnLineView[]
  stockRows: StockRow[]
  costs: Record<string, number>
  qty: Record<string, string>
  prices: Record<string, string>
  /** BE: lotId → trạng thái lô (chỉ lô ≠ AVAILABLE cần có). */
  lotStatus?: Record<string, BatchStatus>
}): ReturnGroup[] {
  const bases: Base[] = args.drugIds.flatMap((drugId) => {
    const usable = usableLots(args.stockRows, drugId, { allowExpired: true })
    const gone = args.saved.filter((l) => l.drugId === drugId && !usable.some((u) => u.lotId === l.lotId))
    const lots = [
      ...usable.map((u) => ({ key: u.lotId, lotId: u.lotId, lotNumber: u.lotNumber, expDate: u.expDate, max: u.onHand ?? 0, blockStatus: args.lotStatus?.[u.lotId] })),
      ...gone.map((l) => ({ key: l.lotId, lotId: l.lotId, lotNumber: l.lotNumber, expDate: l.expDate, max: 0 })),
    ]
    if (lots.length === 0) return []
    const head = usable[0]
    const s = args.saved.find((l) => l.drugId === drugId)
    return [{
      drugId,
      drugCode: head?.drugCode ?? s?.drugCode ?? '',
      drugName: head?.drugName ?? s?.drugName ?? '',
      unitName: head?.unitName ?? s?.unitName ?? '',
      noLot: lots.length === 1 && isDefaultLotNumber(lots[0].lotNumber),
      unitCost: args.costs[drugId] ?? s?.unitCost ?? 0,
      lots,
    }]
  })
  return finish(bases, args.qty, args.prices, {})
}
