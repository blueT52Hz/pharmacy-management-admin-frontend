export type SaleMode = 'quick' | 'normal'

/**
 * PHA-166: POS chỉ còn Bán thường, không cho chuyển chế độ (lựa chọn "Bán nhanh" đã lưu trên máy cũ bị bỏ qua).
 * Kiểu trả về giữ cả `quick` để phần giao diện Bán nhanh còn lại vẫn biên dịch, muốn bật lại chỉ sửa ở đây.
 */
export function useSaleMode(): SaleMode {
  return 'normal'
}
