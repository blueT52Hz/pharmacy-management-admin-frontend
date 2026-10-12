import type { Lot } from '@/api/contract'
import { DEFAULT_LOT_MFG, DEFAULT_LOT_NUMBER, NO_EXPIRY } from '@/lib/default-lot'
import { store } from '@/mocks/store'

let seq = 0

/**
 * NƠI DUY NHẤT tạo lô mặc định của hàng không theo lô. Lô thuộc hàng, không
 * thuộc chi nhánh (như lô thường) nên điều chuyển cộng vào đúng lô này ở kho nhận.
 */
export function getOrCreateDefaultLot(drugId: string): Lot {
  const existing = store.lots.find((l) => l.drugId === drugId && l.isDefault)
  if (existing) return existing
  const lot: Lot = {
    id: `lot-def-${drugId}-${++seq}`,
    drugId,
    lotNumber: DEFAULT_LOT_NUMBER,
    mfgDate: DEFAULT_LOT_MFG,
    expDate: NO_EXPIRY,
    isDefault: true,
  }
  store.lots.push(lot)
  return lot
}
