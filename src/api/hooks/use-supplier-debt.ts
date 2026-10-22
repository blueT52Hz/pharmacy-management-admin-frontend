import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  openReceiptsResponseSchema,
  supplierDebtAdjustmentDetailSchema,
  supplierLedgerPageSchema,
  supplierPaymentDetailSchema,
  type CreateSupplierDebtAdjustmentInput,
  type CreateSupplierPaymentInput,
  type PaymentAllocation,
  type SupplierLedgerRow,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { beAllocatePayment, beOpenReceipts, beSupplierLedger, beSupplierLedgerAll } from './supplier-debt-be-api'

const KEY = ['supplier-debt']

/** Công nợ chế độ BE = tính từ phiếu nhập BE → bật theo domain `goods-receipt` (không thêm domain riêng). */
const beDebt = () => isRealDomain('goods-receipt')
const BE_UNSUPPORTED = 'BE chưa hỗ trợ'

/** Sổ nợ NCC (mới nhất trước). */
export function useSupplierLedger(supplierId: string, page: number, kind?: SupplierLedgerRow['kind']) {
  return useQuery({
    queryKey: [...KEY, 'ledger', supplierId, page, kind ?? 'all'],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      beDebt()
        ? supplierLedgerPageSchema.parse(await beSupplierLedger(supplierId, page, kind))
        : supplierLedgerPageSchema.parse(
            (await api.get(`/suppliers/${supplierId}/debt-ledger`, { params: { page, pageSize: 10, kind } })).data
          ),
  })
}

/** Toàn bộ sổ nợ — cho Xuất file công nợ. */
export async function fetchSupplierLedgerAll(supplierId: string): Promise<SupplierLedgerRow[]> {
  // Mock trả mới nhất trước → BE đảo cho cùng thứ tự.
  if (beDebt()) return (await beSupplierLedgerAll(supplierId)).reverse()
  const { data } = await api.get(`/suppliers/${supplierId}/debt-ledger`, { params: { page: 1, pageSize: 100_000 } })
  return supplierLedgerPageSchema.parse(data).items
}

/** Phiếu nhập còn nợ (cũ trước) — chỉ tải khi mở dialog Thanh toán. */
export function useOpenReceipts(supplierId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'open-receipts', supplierId],
    enabled,
    queryFn: async () =>
      beDebt()
        ? openReceiptsResponseSchema.parse(await beOpenReceipts(supplierId))
        : openReceiptsResponseSchema.parse((await api.get(`/suppliers/${supplierId}/open-receipts`)).data),
  })
}

/** Chi tiết phiếu chi / điều chỉnh: BE không có chứng từ → tắt (dòng tổng hợp không mở được). */
export function useSupplierPayment(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'payment', id],
    enabled: Boolean(id) && !beDebt(),
    queryFn: async () => supplierPaymentDetailSchema.parse((await api.get(`/supplier-payments/${id}`)).data),
  })
}

export function useSupplierAdjustment(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'adjustment', id],
    enabled: Boolean(id) && !beDebt(),
    queryFn: async () => supplierDebtAdjustmentDetailSchema.parse((await api.get(`/supplier-debt-adjustments/${id}`)).data),
  })
}

/** Thanh toán / điều chỉnh / hủy đổi nợ NCC và "Còn nợ" phiếu nhập → làm mới cả ba nơi. */
function useInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: KEY }),
      qc.invalidateQueries({ queryKey: ['suppliers'] }),
      qc.invalidateQueries({ queryKey: ['goods-receipts'] }),
    ])
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateSupplierPayment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierPaymentInput) =>
      supplierPaymentDetailSchema.parse((await api.post('/supplier-payments', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/**
 * Thanh toán phân bổ chế độ BE (R13): PATCH payment từng phiếu. Trả `{done, failed}` — lỗi từng phiếu không
 * làm mutation reject (caller báo rõ phiếu nào đã ghi). Có phiếu ghi được thì làm mới phiếu nhập + công nợ + NCC.
 */
export function useAllocateSupplierPayment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (allocations: PaymentAllocation[]) => beAllocatePayment(allocations),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCancelSupplierPayment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      if (beDebt()) throw new Error(BE_UNSUPPORTED)
      return supplierPaymentDetailSchema.parse((await api.post(`/supplier-payments/${id}/cancel`)).data)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCreateDebtAdjustment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierDebtAdjustmentInput) => {
      if (beDebt()) throw new Error(BE_UNSUPPORTED)
      return supplierDebtAdjustmentDetailSchema.parse((await api.post('/supplier-debt-adjustments', input)).data)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCancelDebtAdjustment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      if (beDebt()) throw new Error(BE_UNSUPPORTED)
      return supplierDebtAdjustmentDetailSchema.parse((await api.post(`/supplier-debt-adjustments/${id}/cancel`)).data)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
