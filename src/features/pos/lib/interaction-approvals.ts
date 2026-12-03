import type { InteractionOverrideInput, InteractionWarning } from '@/api/contract'

/** Một phiếu duyệt đã được cấp cho hoá đơn đang soạn (BE thật). */
export type CartApproval = {
  token: string
  /** Cặp phiếu này còn hiệu lực trong giỏ (rỗng với phiếu duyệt thủ công). */
  keys: string[]
  approverName: string
  reason: string
  /** Hạn dùng để lập đơn (epoch ms). */
  expiresAt: number
  /** Chỉ phiếu thủ công: khoá của lần kiểm tra (đúng giỏ) lúc duyệt. */
  manualKey?: string
}

export const approvalKeyOf = (w: InteractionWarning) => w.approvalKey ?? w.id

/** Cảnh báo chặn bán, cần duyệt: mức nghiêm trọng và có thể cùng một người dùng. */
export const requiredWarnings = (warnings: InteractionWarning[]) =>
  warnings.filter((w) => w.severity === 'major' && (w.activeDrugIds === undefined || w.activeDrugIds.length > 0))

/**
 * Bỏ cặp không còn trong giỏ (xoá thuốc rồi thêm lại phải duyệt lại); phiếu hết cặp thì bỏ, phiếu thủ công giữ.
 * Không đổi gì thì trả lại đúng mảng cũ.
 */
export function pruneApprovals(list: CartApproval[], currentKeys: Set<string>): CartApproval[] {
  let changed = false
  const next = list.flatMap((a) => {
    if (a.manualKey) return [a]
    const keys = a.keys.filter((k) => currentKeys.has(k))
    if (keys.length === a.keys.length) return [a]
    changed = true
    return keys.length > 0 ? [{ ...a, keys }] : []
  })
  return changed ? next : list
}

/** BE từ chối phiếu: bỏ các phiếu quá hạn; không có phiếu nào quá hạn (lý do khác) thì bỏ hết. */
export function dropRejectedApprovals(list: CartApproval[], now = Date.now()): CartApproval[] | undefined {
  const live = list.filter((a) => a.expiresAt > now)
  return live.length > 0 && live.length < list.length ? live : undefined
}

/** Gộp các phiếu đang dùng thành dữ liệu gửi kèm đơn. Không có phiếu → undefined. */
export function toOverride(
  approvals: CartApproval[],
  warnings: InteractionWarning[]
): InteractionOverrideInput | undefined {
  if (approvals.length === 0) return undefined
  const keys = new Set(approvals.flatMap((a) => a.keys))
  const covered = warnings.filter((w) => keys.has(approvalKeyOf(w)))
  const manual = approvals.some((a) => a.manualKey)
  const distinct = (values: string[]) => [...new Set(values)]
  return {
    reason: distinct(approvals.map((a) => a.reason)).join(' | '),
    warningIds: covered.map((w) => w.id),
    warningSummaries: covered.length > 0 ? covered.map((w) => w.description) : ['Kiểm tra thủ công'],
    manual,
    approvalTokens: approvals.map((a) => a.token),
    approverName: distinct(approvals.map((a) => a.approverName)).join(', '),
  }
}

/** So hai bản ghi đè khi quyết định dùng lại đơn PENDING: BE thật so theo danh sách phiếu, mock so theo tham chiếu. */
export function sameOverride(a?: InteractionOverrideInput, b?: InteractionOverrideInput): boolean {
  if (a === b) return true
  if (!a?.approvalTokens || !b?.approvalTokens) return false
  return a.approvalTokens.join(' ') === b.approvalTokens.join(' ')
}

type BuyerLine = { drugId: string; forWhom?: string }

/**
 * Đổi tên "Mua cho" thành mã nhóm ẩn danh (g1, g2...) vì route kiểm tra là công khai. Mã xác định theo tập tên trong
 * giỏ; trả các cặp (thuốc, nhóm) không trùng, đã sắp xếp — đổi số lượng không đổi kết quả.
 */
export function toBuyerGroups(lines: BuyerLine[]): { drugId: string; group?: string }[] {
  const nameOf = (l: BuyerLine) => l.forWhom?.trim().toLowerCase() || undefined
  const names = [...new Set(lines.map(nameOf).filter((n): n is string => !!n))].sort()
  const unique = new Map<string, { drugId: string; group?: string }>()
  for (const l of lines) {
    const name = nameOf(l)
    const group = name ? `g${names.indexOf(name) + 1}` : undefined
    unique.set(`${l.drugId}|${group ?? ''}`, group ? { drugId: l.drugId, group } : { drugId: l.drugId })
  }
  return [...unique.keys()].sort().map((k) => unique.get(k)!)
}
