import { toast } from 'sonner'

const MAX_LINES = 3

/**
 * Toast cảnh báo của BE sau khi tạo/sửa/xác nhận phiếu (vd lô cận date, giá lệch).
 * `warnings` thật là `string[]` (GoodsReceiptWithLines.warnings); nhận thêm `{message}[]` cho an toàn.
 * Tối đa 3 dòng + "và N cảnh báo khác". Rỗng/undefined → không làm gì.
 */
export function toastReceiptWarnings(warnings?: ReadonlyArray<string | { message: string }>) {
  const lines = (warnings ?? []).map((w) => (typeof w === 'string' ? w : w.message)).filter(Boolean)
  if (lines.length === 0) return
  const shown = lines.slice(0, MAX_LINES)
  const rest = lines.length - shown.length
  toast.warning('Phiếu nhập có cảnh báo', {
    description: [...shown, ...(rest > 0 ? [`và ${rest} cảnh báo khác`] : [])].join('\n'),
    duration: 10_000,
    style: { whiteSpace: 'pre-line' },
  })
}
