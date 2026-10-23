import {
  bePageSchema,
  type CreateSupplierDebtAdjustmentInput,
  type CreateSupplierPaymentInput,
  type SupplierDebtAdjustmentDetail,
  type SupplierLedgerRow,
  type SupplierPaymentDetail,
} from '@/api/contract'
import {
  beAdjustmentSchema,
  beLedgerRowSchema,
  beOpenReceiptsSchema,
  bePaymentSchema,
  toBeAdjustmentCreate,
  toBePaymentCreate,
  toFeAdjustmentDetail,
  toFeLedgerRow,
  toFeOpenReceipts,
  toFePaymentDetail,
} from '@/api/adapters/be-supplier-debt-adapter'
import { api } from '@/api/client'
import { fetchAllBePages } from './be-fetch-all-pages'

/**
 * Công nợ NCC chế độ BE (đợt 4, phase 05): sổ nợ, phiếu còn nợ, phiếu chi (TTPN) và điều chỉnh nợ (DCN) đều là
 * chứng từ thật của BE — không còn tính phía FE từ phiếu nhập. Thanh toán = 1 request `POST /supplier-payment`
 * phân bổ vào nhiều phiếu nhập (nguyên tử: sai một dòng → rollback cả phiếu, mã 1714 khi vượt nợ).
 */

const BE_KIND = { receipt: 'RECEIPT', payment: 'PAYMENT', adjustment: 'ADJUSTMENT' } as const

/** Một trang sổ nợ (mới nhất trước). Lọc `kind` ở BE SAU khi cộng dồn nên số dư từng dòng vẫn đúng. */
export async function beSupplierLedger(supplierId: string, page: number, kind?: SupplierLedgerRow['kind'], pageSize = 10) {
  // BE chưa đưa "Trả hàng nhập" vào sổ nợ (đợt trả hàng) → lọc loại này không có dòng nào.
  if (kind === 'return') return { items: [] as SupplierLedgerRow[], total: 0, page, pageSize }
  const res = bePageSchema(beLedgerRowSchema).parse(
    (await api.get(`/supplier-debt/${supplierId}/ledger`, {
      params: { page, limit: pageSize, kind: kind ? BE_KIND[kind] : undefined },
    })).data
  )
  return { items: res.hits.map(toFeLedgerRow), total: res.total, page: res.page, pageSize: res.limit }
}

/** Toàn bộ sổ nợ (mới nhất trước) — cho Xuất file công nợ. */
export async function beSupplierLedgerAll(supplierId: string): Promise<SupplierLedgerRow[]> {
  return (await fetchAllBePages(`/supplier-debt/${supplierId}/ledger`, beLedgerRowSchema)).map(toFeLedgerRow)
}

/** Phiếu CONFIRMED còn nợ (cũ trước) + trần trả `payCap` do server tính (đã gồm điều chỉnh của chi nhánh). */
export async function beOpenReceipts(supplierId: string) {
  return toFeOpenReceipts(beOpenReceiptsSchema.parse((await api.get(`/supplier-debt/${supplierId}/open-receipts`)).data))
}

/** Nợ của ĐÚNG một chi nhánh (đã gồm điều chỉnh của chi nhánh đó) — số dialog Điều chỉnh hiện và gửi làm `expectedDebtBefore`. */
export async function beBranchDebt(supplierId: string, branchId: string): Promise<number> {
  return beOpenReceiptsSchema.parse((await api.get(`/supplier-debt/${supplierId}/open-receipts`, { params: { branchId } })).data).debt
}

export async function beCreateSupplierPayment(input: CreateSupplierPaymentInput): Promise<SupplierPaymentDetail> {
  return toFePaymentDetail(bePaymentSchema.parse((await api.post('/supplier-payment', toBePaymentCreate(input))).data))
}

export async function beGetSupplierPayment(id: string): Promise<SupplierPaymentDetail> {
  return toFePaymentDetail(bePaymentSchema.parse((await api.get(`/supplier-payment/${id}`)).data))
}

export async function beCancelSupplierPayment(id: string): Promise<SupplierPaymentDetail> {
  return toFePaymentDetail(bePaymentSchema.parse((await api.post(`/supplier-payment/${id}/cancel`, {})).data))
}

export async function beCreateDebtAdjustment(input: CreateSupplierDebtAdjustmentInput): Promise<SupplierDebtAdjustmentDetail> {
  return toFeAdjustmentDetail(beAdjustmentSchema.parse((await api.post('/supplier-debt-adjustment', toBeAdjustmentCreate(input))).data))
}

export async function beGetDebtAdjustment(id: string): Promise<SupplierDebtAdjustmentDetail> {
  return toFeAdjustmentDetail(beAdjustmentSchema.parse((await api.get(`/supplier-debt-adjustment/${id}`)).data))
}

export async function beCancelDebtAdjustment(id: string): Promise<SupplierDebtAdjustmentDetail> {
  return toFeAdjustmentDetail(beAdjustmentSchema.parse((await api.post(`/supplier-debt-adjustment/${id}/cancel`, {})).data))
}
