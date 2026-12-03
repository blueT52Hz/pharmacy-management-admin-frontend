/**
 * Sổ kho gom theo phiếu (BE `GET /stock/movements/documents`): loại hiển thị, trạng thái liên thông của phiếu và lý do
 * từng dòng không gửi CSDL Dược. Nhãn ở đây là dự phòng — ưu tiên `typeLabel` / `reasonText` BE trả.
 */

/** Loại biến động HIỂN THỊ (BE `StockLedgerType`): `ADJUST` cũ đã tách thành Kiểm kho + Xuất dùng nội bộ. */
export const STOCK_LEDGER_TYPES = [
  'IMPORT',
  'SALE',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'STOCK_TAKE',
  'INTERNAL_USE',
  'DISPOSE',
  'RETURN_IN',
  'RETURN_OUT',
] as const
export type StockLedgerType = (typeof STOCK_LEDGER_TYPES)[number]

export const STOCK_LEDGER_TYPE_LABELS: Record<StockLedgerType, string> = {
  IMPORT: 'Nhập hàng',
  SALE: 'Bán hàng',
  TRANSFER_OUT: 'Chuyển đi',
  TRANSFER_IN: 'Nhận chuyển đến',
  STOCK_TAKE: 'Kiểm kho',
  INTERNAL_USE: 'Xuất dùng nội bộ',
  DISPOSE: 'Xuất huỷ',
  RETURN_IN: 'Khách trả hàng',
  RETURN_OUT: 'Trả hàng nhà cung cấp',
}

/** Trạng thái liên thông gộp của một phiếu (BE `LedgerDqgState.status`). */
export const LEDGER_DQG_STATUSES = [
  'SENT',
  'SENDING',
  'PENDING',
  'ERROR',
  'OUT_OF_SCOPE',
  'BEFORE_CONNECTION',
  'DISCONNECTED',
] as const
export type LedgerDqgStatus = (typeof LEDGER_DQG_STATUSES)[number]

export const LEDGER_DQG_STATUS_LABELS: Record<LedgerDqgStatus, string> = {
  SENT: 'Đã gửi',
  SENDING: 'Đang gửi',
  PENDING: 'Chưa gửi',
  ERROR: 'Lỗi',
  OUT_OF_SCOPE: 'Ngoài phạm vi',
  BEFORE_CONNECTION: 'Trước kết nối',
  DISCONNECTED: 'Đã ngắt kết nối',
}

/** Mã lý do một dòng không được gửi CSDL Dược (BE `LedgerDqgLine.reason`) → câu dự phòng khi BE không kèm `reasonText`. */
export const LEDGER_DQG_REASON_LABELS: Record<string, string> = {
  NOT_DRUG: 'Hàng hoá, không phải thuốc',
  NOT_DQG: 'Thuốc tự thêm, không có trong danh mục CSDL Dược',
  NO_LOT: 'Chưa quản lý theo lô (CSDL Dược bắt buộc có số lô)',
  CODE_TOO_LONG: 'Mã thuốc dài quá 20 ký tự',
  NO_PACKAGING: 'CSDL Dược chưa có quy cách đóng gói của thuốc — chưa gửi được, chờ CSDL bổ sung',
  MISSING_UNIT_CODE: 'Đơn vị cơ bản chưa ghép mã đơn vị quốc gia',
  UNIT_NOT_IN_PACKAGING:
    'Đơn vị cơ bản không thuộc quy cách đóng gói của thuốc',
  BEFORE_CONNECTION: 'Phát sinh trước khi chi nhánh kết nối CSDL Dược',
  NOT_IN_SENT_PAYLOAD: 'Không có trong phiếu đã gửi (dữ liệu lúc gửi)',
  MISSING_COUNT_DATA: 'Phiếu kiểm cũ thiếu tồn hệ thống/thực đếm',
  NET_ZERO:
    'Các bút toán của lô bù trừ nhau (ròng không dương) nên không có dòng để gửi',
}

/** Màn mở chứng từ gốc (BE `document.screen`); cùng tập với `DqgTransaction.docLink.screen`. */
export const LEDGER_DOC_SCREENS = [
  'sales_order',
  'goods_receipt',
  'purchase_return',
  'stock_count',
  'disposal',
  'internal_use',
  'stock_transfer',
] as const
export type LedgerDocScreen = (typeof LEDGER_DOC_SCREENS)[number]
