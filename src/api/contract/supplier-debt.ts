import { z } from 'zod'
import { idSchema } from './common'
import { debtDocStatusSchema } from './supplier-payment'

export const SUPPLIER_LEDGER_KIND_LABELS = {
  receipt: 'Nhập hàng',
  payment: 'Thanh toán',
  adjustment: 'Điều chỉnh',
  return: 'Trả hàng nhập',
} as const

/** Một dòng sổ nợ NCC. amount có dấu: nhập hàng +, thanh toán −, điều chỉnh ±, trả hàng nhập −. */
export const supplierLedgerRowSchema = z.object({
  kind: z.enum(['receipt', 'payment', 'adjustment', 'return']),
  id: idSchema,
  code: z.string(),
  at: z.string(),
  amount: z.number(),
  /** Nợ còn lại sau giao dịch (dòng đã hủy: giữ nguyên số dư trước đó). */
  balanceAfter: z.number(),
  status: debtDocStatusSchema,
})
export type SupplierLedgerRow = z.infer<typeof supplierLedgerRowSchema>

export const supplierLedgerPageSchema = z.object({
  items: z.array(supplierLedgerRowSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

/** Phiếu nhập còn nợ — bảng phân bổ của dialog Thanh toán. */
export const openReceiptSchema = z.object({
  id: idSchema,
  code: z.string(),
  receiptDate: z.string(),
  branchName: z.string(),
  totalAmount: z.number(),
  paidAmount: z.number(),
  remaining: z.number(),
})
export type OpenReceipt = z.infer<typeof openReceiptSchema>

/** Phiếu còn nợ + mức trả tối đa thật (đã tính điều chỉnh cấp chuỗi) để dialog chặn trước khi gửi. */
export const openReceiptsResponseSchema = z.object({
  items: z.array(openReceiptSchema),
  payCap: z.number(),
})
