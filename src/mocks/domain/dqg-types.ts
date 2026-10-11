import type { DqgTransaction } from '@/api/contract'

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
  /** `reason` của spec. Phiếu kiểm kê không có. */
  reason?: 'supplier' | 'sale-retail'
  referenceNumber: string
  note?: string
  items: DqgDraftItem[]
}

/** Bản ghi trong store: contract + phần nội bộ không trả ra ngoài. */
export interface DqgTransactionRecord extends DqgTransaction {
  draft: DqgDraft
  /** Số lần đã gửi (gửi lại tăng lên). Dùng để tính trạng thái tiền định. */
  sendAttempts: number
}
