import type { StockRow } from '@/api/contract'
import { isDefaultLotNumber } from '@/lib/default-lot'
import { isExpired } from '@/lib/expiry'

/**
 * Gom lô theo thuốc cho các phiếu xuất theo lô (Xuất dùng nội bộ, Xuất huỷ).
 * Khác nhau duy nhất ở `allowExpired`: phiếu nội bộ không được xuất lô hết hạn; phiếu huỷ thì được.
 */
export type LotRules = { allowExpired: boolean }

/** Dòng đã lưu tối thiểu — InternalUseLineView và DisposalLineView đều khớp. */
export type SavedLotLine = {
  lotId: string
  drugId: string
  drugCode: string
  drugName: string
  unitName: string
  lotNumber: string
  expDate: string
  qty: number
  displayCost: number
}

/** Một lô hiển thị trong phiếu. `onHand` null = chỉ xem (không cần tồn). */
export type EditorLot = {
  lotId: string
  drugId: string
  drugCode: string
  drugName: string
  unitName: string
  lotNumber: string
  expDate: string
  onHand: number | null
}
export type GroupLot = EditorLot & { qty: number; over: boolean }
export type LotGroup = {
  drugId: string
  drugCode: string
  drugName: string
  unitName: string
  /** Hàng không theo lô: 1 dòng, không dòng con (KiotViet). */
  noLot: boolean
  lots: GroupLot[]
  total: number
  unitCost: number
  value: number
  over: boolean
}

export const toQty = (s: string | undefined) => (s && /^\d+$/.test(s) ? Number(s) : 0)

/**
 * HSD sớm trước; cùng HSD theo số lô (client không biết giờ nhập kho — server mới FIFO đủ).
 * Phiếu huỷ dùng cùng thứ tự: lô hết hạn có HSD nhỏ nhất nên tự lên đầu và được rải trước.
 */
const byFefo = (a: EditorLot, b: EditorLot) =>
  a.expDate.localeCompare(b.expDate) || a.lotNumber.localeCompare(b.lotNumber)

const fromStock = (r: StockRow): EditorLot => ({
  lotId: r.lot.id, drugId: r.drugId, drugCode: r.drugCode, drugName: r.drugName, unitName: r.baseUnitName,
  lotNumber: r.lot.lotNumber, expDate: r.lot.expDate, onHand: r.qtyOnHand,
})
const fromSaved = (l: SavedLotLine, onHand: number | null): EditorLot => ({
  lotId: l.lotId, drugId: l.drugId, drugCode: l.drugCode, drugName: l.drugName, unitName: l.unitName,
  lotNumber: l.lotNumber, expDate: l.expDate, onHand,
})

/** Lô còn xuất được của thuốc: còn tồn (+ còn hạn nếu `allowExpired` tắt), theo HSD tăng dần. */
export const usableLots = (stockRows: StockRow[], drugId: string, rules: LotRules) =>
  stockRows
    .filter((r) => r.drugId === drugId && r.qtyOnHand > 0 && (rules.allowExpired || !isExpired(r.lot.expDate)))
    .map(fromStock)
    .sort(byFefo)

/**
 * Rải `total` vào lô theo thứ tự đã sắp. Không đủ tồn thì PHẦN DƯ dồn vào lô cuối — giữ đúng số người gõ,
 * ô lô cuối đỏ (vượt tồn) để người dùng tự quyết, thay vì lặng lẽ cắt bớt.
 */
export function spreadFefo(lots: EditorLot[], total: number): Record<string, string> {
  const out: Record<string, string> = {}
  let rest = total
  lots.forEach((l, i) => {
    const take = i === lots.length - 1 ? rest : Math.min(l.onHand ?? 0, rest)
    out[l.lotId] = String(take)
    rest -= take
  })
  return out
}

/**
 * Số dòng LÔ (SL > 0) mà `addDrugs(totals)` sẽ THÊM vào phiếu — tính trước để chặn phiếu vượt 200 dòng.
 * Hàng không còn lô dùng được bị editor từ chối nên không tính.
 */
export function countAddedLotLines(groups: LotGroup[], stockRows: StockRow[], rules: LotRules, totals: Record<string, number>): number {
  let added = 0
  for (const [id, n] of Object.entries(totals)) {
    const g = groups.find((x) => x.drugId === id)
    const lots = g?.lots ?? usableLots(stockRows, id, rules)
    if (lots.length === 0) continue
    const after = Object.values(spreadFefo(lots, (g?.total ?? 0) + n)).filter((v) => toQty(v) > 0).length
    added += Math.max(0, after - (g ? g.lots.filter((l) => l.qty > 0).length : 0))
  }
  return added
}

type Args = {
  drugIds: string[]
  savedLines: SavedLotLine[]
  stockRows: StockRow[]
  qty: Record<string, string>
  costs: Record<string, number>
  /** Phiếu tạm đang sửa: hiện mọi lô xuất được + lô đã lưu. Chỉ xem: chỉ lô đã lưu. */
  editable: boolean
}

/** Gom lô theo thuốc theo đúng thứ tự thêm vào phiếu. */
export function buildGroups({ drugIds, savedLines, stockRows, qty, costs, editable }: Args, rules: LotRules): LotGroup[] {
  return drugIds.flatMap((drugId) => {
    const saved = savedLines.filter((l) => l.drugId === drugId)
    let lots: EditorLot[]
    if (editable) {
      const usable = usableLots(stockRows, drugId, rules)
      // allowExpired tắt: lô hết hạn coi như tồn 0 → FEFO không rải vào, SL cũ còn trong ô → đỏ,
      // khoá Lưu/Hoàn thành (server cũng chặn LOT_EXPIRED). /stock vẫn trả lô hết hạn còn tồn nên phải chặn ở đây.
      const onHandOf = (l: SavedLotLine) =>
        !rules.allowExpired && isExpired(l.expDate) ? 0 : (stockRows.find((r) => r.lot.id === l.lotId)?.qtyOnHand ?? 0)
      // Lô đã lưu nhưng nay hết tồn / hết hạn vẫn phải hiện để người dùng thấy và bỏ.
      const extra = saved
        .filter((l) => !usable.some((u) => u.lotId === l.lotId))
        .map((l) => fromSaved(l, onHandOf(l)))
      lots = [...usable, ...extra].sort(byFefo)
    } else {
      lots = saved.map((l) => fromSaved(l, null)).sort(byFefo)
    }
    if (lots.length === 0) return [] // tồn chưa tải xong
    const head = lots[0]
    const cost = editable ? (costs[drugId] ?? saved[0]?.displayCost ?? 0) : (saved[0]?.displayCost ?? 0)
    const groupLots: GroupLot[] = lots.map((l) => {
      const q = toQty(qty[l.lotId])
      return { ...l, qty: q, over: l.onHand !== null && q > l.onHand }
    })
    const total = groupLots.reduce((s, l) => s + l.qty, 0)
    // Chỉ xem: giá trị theo giá vốn đã chụp của từng dòng.
    const value = editable ? total * cost : saved.reduce((s, l) => s + l.qty * l.displayCost, 0)
    return [{
      drugId,
      drugCode: head.drugCode,
      drugName: head.drugName,
      unitName: head.unitName,
      noLot: lots.length === 1 && isDefaultLotNumber(head.lotNumber),
      lots: groupLots,
      total,
      unitCost: cost,
      value,
      over: groupLots.some((l) => l.over),
    }]
  })
}
