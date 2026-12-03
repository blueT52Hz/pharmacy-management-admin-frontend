import type { SalePrescription } from '@/api/contract'

/**
 * Dấu vân tay thông tin đơn thuốc, lưu cùng đơn chờ thu: đổi bất kỳ trường nào thì phải cập nhật lại đơn trên BE.
 * `undefined` = giỏ không có đơn thuốc (khác với đơn thuốc để trống hết).
 */
export function prescriptionKey(rx: SalePrescription | undefined): string | undefined {
  if (!rx) return undefined
  return JSON.stringify([rx.code, rx.prescribedAt, rx.doctorName, rx.facility, rx.diagnosis].map((v) => v?.trim() ?? ''))
}
