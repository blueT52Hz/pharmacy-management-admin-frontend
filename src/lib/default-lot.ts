/**
 * Lô mặc định cho hàng KHÔNG quản lý theo lô (spec §3.2).
 * Dùng giá trị canh gác thay vì null để expDate giữ kiểu string ở mọi schema:
 * FEFO tự xếp lô này cuối, isExpired() luôn false, báo cáo cận hạn tự loại.
 * UI KHÔNG được in thẳng các giá trị này — luôn qua formatLotNumber/formatIsoDate.
 */
export const DEFAULT_LOT_NUMBER = 'KHONG-LO'
export const DEFAULT_LOT_MFG = '2000-01-01'
export const NO_EXPIRY = '9999-12-31'
/** Hạn gửi BE cho hàng không theo lô (BE chỉ nhận năm ≤ 2999) — đọc về thì coi là không lô. */
export const BE_NO_EXPIRY = '2999-12-31'

export const isDefaultLotNumber = (lotNumber: string) => lotNumber === DEFAULT_LOT_NUMBER
/**
 * HSD canh gác của hàng không theo lô: FE dùng 9999-12-31, BE trả 2999-12-31 (lô KHONG-LO). Nhận cả hai — trước chỉ
 * nhận 9999 nên lô BE hiện "HSD 31/12/2999 · còn 355422 ngày" ở POS. Chỉ so phần ngày (BE có thể kèm giờ).
 */
export const isNoExpiry = (expDate: string) => {
  const day = expDate.slice(0, 10)
  return day === NO_EXPIRY || day === BE_NO_EXPIRY
}

/** Số lô để hiển thị: lô mặc định → "Không theo lô". */
export const formatLotNumber = (lotNumber: string) =>
  isDefaultLotNumber(lotNumber) ? 'Không theo lô' : lotNumber
