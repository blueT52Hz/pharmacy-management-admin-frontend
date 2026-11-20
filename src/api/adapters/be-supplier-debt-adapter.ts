import { z } from 'zod'
import type {
  CreateSupplierDebtAdjustmentInput,
  CreateSupplierPaymentInput,
  OpenReceipt,
  SupplierDebtAdjustmentDetail,
  SupplierLedgerRow,
  SupplierPaymentDetail,
  SupplierPaymentMethod,
} from '@/api/contract'

/**
 * Công nợ NCC BE (`/supplier-payment`, `/supplier-debt-adjustment`, `/supplier-debt/*`) ↔ view model FE.
 * Enum BE IN HOA → FE chữ thường: CASH/BANK_TRANSFER → cash/transfer, COMPLETED/CANCELLED → completed/cancelled,
 * RECEIPT/PAYMENT/ADJUSTMENT → receipt/payment/adjustment. Tiền BE đã là number (server đổi bigint).
 */

const status = z.enum(['COMPLETED', 'CANCELLED']).transform((s) => (s === 'CANCELLED' ? 'cancelled' : 'completed') as 'completed' | 'cancelled')
const brief = z.object({ id: z.string(), fullName: z.string() }).nullish()
const named = z.object({ id: z.string(), name: z.string() })

export const beLedgerRowSchema = z.object({
  kind: z.enum(['RECEIPT', 'PAYMENT', 'ADJUSTMENT', 'RETURN']),
  id: z.string(),
  code: z.string(),
  at: z.string(),
  amount: z.coerce.number(),
  balanceAfter: z.coerce.number(),
  status,
})
export type BeLedgerRow = z.infer<typeof beLedgerRowSchema>

const FE_LEDGER_KIND = { RECEIPT: 'receipt', PAYMENT: 'payment', ADJUSTMENT: 'adjustment', RETURN: 'return' } as const

export const toFeLedgerRow = (r: BeLedgerRow): SupplierLedgerRow => ({ ...r, kind: FE_LEDGER_KIND[r.kind] })

export const beOpenReceiptsSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    code: z.string(),
    receivedAt: z.string().nullish(),
    branch: named,
    totalAmount: z.coerce.number(),
    paidAmount: z.coerce.number(),
    remaining: z.coerce.number(),
  })),
  payCap: z.coerce.number(),
  /** Nợ của chi nhánh đang xem (phiếu nhập + điều chỉnh của chi nhánh), có thể âm với dữ liệu cũ. */
  debt: z.coerce.number(),
})

export const toFeOpenReceipts = (raw: z.infer<typeof beOpenReceiptsSchema>): { items: OpenReceipt[]; payCap: number } => ({
  payCap: raw.payCap,
  items: raw.items.map((r) => ({
    id: r.id, code: r.code, receiptDate: r.receivedAt ?? '', branchName: r.branch.name,
    totalAmount: r.totalAmount, paidAmount: r.paidAmount, remaining: r.remaining,
  })),
})

export const bePaymentSchema = z.object({
  id: z.string(),
  code: z.string(),
  supplierId: z.string(),
  branchId: z.string(),
  paidAt: z.string(),
  method: z.enum(['CASH', 'BANK_TRANSFER']),
  amount: z.coerce.number(),
  note: z.string().nullish(),
  source: z.enum(['MANUAL', 'RECEIPT']),
  status,
  createdAt: z.string(),
  cancelledAt: z.string().nullish(),
  supplier: z.object({ id: z.string(), name: z.string() }),
  branch: named,
  createdByUser: brief,
  cancelledByUser: brief,
  allocations: z.array(z.object({
    receiptId: z.string(),
    amount: z.coerce.number(),
    receipt: z.object({ id: z.string(), code: z.string() }),
  })),
  canCancel: z.boolean().default(false),
  partial: z.boolean().default(false),
})

export const toFePaymentDetail = (r: z.infer<typeof bePaymentSchema>): SupplierPaymentDetail => ({
  id: r.id, code: r.code, supplierId: r.supplierId, branchId: r.branchId, paidAt: r.paidAt,
  method: (r.method === 'CASH' ? 'cash' : 'transfer') satisfies SupplierPaymentMethod,
  amount: r.amount, note: r.note ?? '', source: r.source === 'RECEIPT' ? 'receipt' : 'manual',
  status: r.status, createdBy: r.createdByUser?.id ?? 'be-unknown', createdAt: r.createdAt,
  cancelledBy: r.cancelledByUser?.id, cancelledAt: r.cancelledAt ?? undefined,
  allocations: r.allocations.map((a) => ({ receiptId: a.receiptId, amount: a.amount, receiptCode: a.receipt.code })),
  supplierName: r.supplier.name, branchName: r.branch.name, createdByName: r.createdByUser?.fullName ?? '',
  canCancel: r.canCancel,
  partial: r.partial,
})

export const beAdjustmentSchema = z.object({
  id: z.string(),
  code: z.string(),
  supplierId: z.string(),
  branchId: z.string(),
  adjustedAt: z.string(),
  debtBefore: z.coerce.number(),
  debtAfter: z.coerce.number(),
  delta: z.coerce.number(),
  note: z.string().nullish(),
  status,
  createdAt: z.string(),
  cancelledAt: z.string().nullish(),
  supplier: z.object({ id: z.string(), name: z.string() }),
  branch: named,
  createdByUser: brief,
  cancelledByUser: brief,
})

export const toFeAdjustmentDetail = (r: z.infer<typeof beAdjustmentSchema>): SupplierDebtAdjustmentDetail => ({
  id: r.id, code: r.code, supplierId: r.supplierId, branchId: r.branchId, adjustedAt: r.adjustedAt,
  debtBefore: r.debtBefore, debtAfter: r.debtAfter, delta: r.delta, note: r.note ?? '', status: r.status,
  createdBy: r.createdByUser?.id ?? 'be-unknown', createdAt: r.createdAt,
  cancelledBy: r.cancelledByUser?.id, cancelledAt: r.cancelledAt ?? undefined,
  supplierName: r.supplier.name, branchName: r.branch.name, createdByName: r.createdByUser?.fullName ?? '',
})

/** FE → BE lập phiếu chi: `note` trống = bỏ khỏi payload; `branchId` ADMIN bắt buộc, nhân viên chi nhánh bị ép về chi nhánh mình. */
export const toBePaymentCreate = (i: CreateSupplierPaymentInput) => ({
  supplierId: i.supplierId,
  branchId: i.branchId,
  paidAt: i.paidAt,
  method: i.method === 'cash' ? 'CASH' : 'BANK_TRANSFER',
  ...(i.note.trim() ? { note: i.note.trim() } : {}),
  allocations: i.allocations.map((a) => ({ receiptId: a.receiptId, amount: Math.round(a.amount) })),
})

export const toBeAdjustmentCreate = (i: CreateSupplierDebtAdjustmentInput) => ({
  supplierId: i.supplierId,
  branchId: i.branchId,
  adjustedAt: i.adjustedAt,
  debtAfter: Math.round(i.debtAfter),
  // BE bắt buộc: nợ chi nhánh người dùng đã thấy (khoá chống tính chênh lệch trên số cũ).
  expectedDebtBefore: Math.round(i.expectedDebtBefore ?? 0),
  note: i.note.trim(),
})
