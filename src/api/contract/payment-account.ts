import { z } from 'zod'

/** Tài khoản nhận tiền chuyển khoản + giao dịch ngân hàng (chỉ có ở backend thật, PHA-51). */
export const paymentProviderSchema = z.enum(['MANUAL', 'SEPAY', 'PAY2S'])
export type PaymentProvider = z.infer<typeof paymentProviderSchema>
export const PAYMENT_PROVIDER_LABELS: Record<PaymentProvider, string> = {
  MANUAL: 'Thủ công',
  SEPAY: 'SePay',
  PAY2S: 'Pay2S',
}

export const activePaymentAccountSchema = z.object({
  id: z.string(),
  bankCode: z.string(),
  bankName: z.string(),
  accountNumber: z.string(),
  accountHolder: z.string(),
  provider: paymentProviderSchema,
  isDefault: z.boolean(),
})
export type ActivePaymentAccount = z.infer<typeof activePaymentAccountSchema>

export const paymentAccountSchema = activePaymentAccountSchema.extend({
  isActive: z.boolean(),
  webhookConfigured: z.boolean(),
  webhookPath: z.string(),
})
export type PaymentAccount = z.infer<typeof paymentAccountSchema>

export interface PaymentAccountInput {
  bankCode: string
  bankName: string
  accountNumber: string
  accountHolder: string
  provider: PaymentProvider
  /** Chỉ ghi; bỏ trống = giữ khoá đang có. */
  webhookSecret?: string
  isDefault?: boolean
  isActive?: boolean
}

export const BANK_TRANSACTION_REASON_LABELS = {
  NO_ORDER_CODE: 'Nội dung không có mã đơn',
  ORDER_NOT_FOUND: 'Không tìm thấy đơn',
  AMOUNT_MISMATCH: 'Số tiền không khớp',
  ORDER_NOT_PENDING: 'Đơn không còn chờ thu',
  ACCOUNT_MISMATCH: 'Sai số tài khoản',
  PAY_FAILED: 'Thu tiền lỗi',
} as const

export const bankTransactionSchema = z.object({
  id: z.string(),
  provider: paymentProviderSchema,
  amount: z.coerce.number(),
  content: z.string(),
  accountNumber: z.string(),
  transactedAt: z.string(),
  status: z.enum(['RECEIVED', 'MATCHED', 'UNMATCHED', 'RESOLVED']),
  reason: z
    .enum(['NO_ORDER_CODE', 'ORDER_NOT_FOUND', 'AMOUNT_MISMATCH', 'ORDER_NOT_PENDING', 'ACCOUNT_MISMATCH', 'PAY_FAILED'])
    .nullish(),
  reasonDetail: z.string().nullish(),
  account: z.object({ bankName: z.string(), accountNumber: z.string() }),
  order: z.object({ id: z.string(), code: z.string() }).nullish(),
})
export type BankTransaction = z.infer<typeof bankTransactionSchema>
