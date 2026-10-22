import type { Lot } from '@/api/contract'
import { DEFAULT_LOT_MFG, DEFAULT_LOT_NUMBER, NO_EXPIRY } from '@/lib/default-lot'

/** Tiện ích lô dùng chung cho nạp đầu (stock-bridge) và replay (stock-bridge-replay). */

/** BE trả ngày dạng ISO hoặc YYYY-MM-DD; lô mock chỉ giữ phần ngày. */
export const toDateOnly = (value: string): string => value.slice(0, 10)

/** Lô BE không có ngày sản xuất → giả định 2 năm trước hạn (như seed mock); lô mock bắt buộc có mfgDate. */
export function bridgeMfgDate(mfg: string | null | undefined, exp: string): string {
  if (mfg) return toDateOnly(mfg)
  const [y, m, d] = toDateOnly(exp).split('-')
  return `${Number(y) - 2}-${m}-${d}`
}

/** Số lô BE `KHONG-LO` (hàng không theo lô, R5) ↔ lô mặc định FE. */
export const isBridgeNoLot = (batchNumber: string): boolean => batchNumber === DEFAULT_LOT_NUMBER

/** Lô mặc định dựng sẵn (id do caller đặt) cho hàng không theo lô. */
export const defaultLotOf = (id: string, drugId: string): Lot => ({
  id, drugId, lotNumber: DEFAULT_LOT_NUMBER, mfgDate: DEFAULT_LOT_MFG, expDate: NO_EXPIRY, isDefault: true,
})
