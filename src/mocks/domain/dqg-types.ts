import type { DqgConnectionType, DqgTransaction } from '@/api/contract'

/**
 * Kiểu nội bộ của mô phỏng liên thông DQG (không đi qua contract).
 * Tách riêng để store.ts import được mà không vòng với domain.
 */

/** Một dòng thuốc của chứng từ, dùng id NỘI BỘ. Mã quốc gia chỉ tra lúc gửi. */
export interface DqgDraftItem {
  drugId: string
  unitId: string
  quantity: number
  batchNo: string
  /** YYYY-MM-DD. */
  expiryDate: string
  /** Đơn giá theo `unitId`. Không có ở phiếu kiểm kê. */
  price?: number
  /** Chỉ phiếu kiểm kê. */
  systemQuantity?: number
  actualQuantity?: number
}

/**
 * Nháp chứng từ liên thông, sinh lúc chứng từ được xác nhận.
 *
 * RÀNG BUỘC QUYỀN RIÊNG TƯ: kiểu này CỐ Ý không có chỗ cho dữ liệu khách hàng
 * (customerId, tên, SĐT, địa chỉ). Đừng thêm.
 */
export interface DqgDraft {
  /** Datetime theo spec: YYYY-MM-DDThh:mm:ss, giờ Hà Nội. */
  transactionDate: string
  /** `reason` của spec. Phiếu kiểm kê không có. `opening-balance` = nhập tồn đầu kỳ; `other` = xuất khác (dùng nội bộ); `destroy` = xuất huỷ; `return` (phiếu xuất) = xuất trả hàng nhà cung cấp (tr.42). */
  reason?: 'supplier' | 'sale-retail' | 'opening-balance' | 'other' | 'destroy' | 'return'
  referenceNumber: string
  note?: string
  items: DqgDraftItem[]
}

/** Bản ghi trong store: contract + phần nội bộ không trả ra ngoài. */
export interface DqgTransactionRecord extends Omit<DqgTransaction, 'warnings'> {
  draft: DqgDraft
  /** Số lần đã gửi (gửi lại tăng lên). Dùng để tính trạng thái tiền định. */
  sendAttempts: number
}

/** Token DQG mô phỏng: chỉ "backend" giữ, không bao giờ trả về frontend. */
export interface DqgAccessToken {
  accessToken: string
  expiresAt: string
}

/** Tài khoản cơ sở chính, dùng chung cho mọi chi nhánh kiểu chuỗi. */
export interface DqgChainAccountRecord {
  username: string
  /** Mật khẩu ĐÃ Base64 — đúng dạng gửi /auth/login. Backend thật phải mã hoá khi lưu. */
  passwordB64: string
  token: DqgAccessToken
  connectedAt: string
}

/** Kết nối của một chi nhánh. retail/wholesale giữ credential riêng; chain dùng tài khoản chính. */
export interface DqgConnectionRecord {
  branchId: string
  connectionType: DqgConnectionType
  username?: string
  passwordB64?: string
  token?: DqgAccessToken
  storeId?: string
  practiceLicenseCode?: string
  connectedAt: string
}
