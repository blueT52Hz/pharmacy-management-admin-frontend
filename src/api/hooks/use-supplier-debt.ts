import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  openReceiptsResponseSchema,
  supplierDebtAdjustmentDetailSchema,
  supplierLedgerPageSchema,
  supplierPaymentDetailSchema,
  type CreateSupplierDebtAdjustmentInput,
  type CreateSupplierPaymentInput,
  type SupplierLedgerRow,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['supplier-debt']

/** Sổ nợ NCC (mới nhất trước). */
export function useSupplierLedger(supplierId: string, page: number, kind?: SupplierLedgerRow['kind']) {
  return useQuery({
    queryKey: [...KEY, 'ledger', supplierId, page, kind ?? 'all'],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      supplierLedgerPageSchema.parse(
        (await api.get(`/suppliers/${supplierId}/debt-ledger`, { params: { page, pageSize: 10, kind } })).data
      ),
  })
}

/** Toàn bộ sổ nợ — cho Xuất file công nợ. */
export async function fetchSupplierLedgerAll(supplierId: string): Promise<SupplierLedgerRow[]> {
  const { data } = await api.get(`/suppliers/${supplierId}/debt-ledger`, { params: { page: 1, pageSize: 100_000 } })
  return supplierLedgerPageSchema.parse(data).items
}

/** Phiếu nhập còn nợ (cũ trước) — chỉ tải khi mở dialog Thanh toán. */
export function useOpenReceipts(supplierId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'open-receipts', supplierId],
    enabled,
    queryFn: async () => openReceiptsResponseSchema.parse((await api.get(`/suppliers/${supplierId}/open-receipts`)).data),
  })
}

export function useSupplierPayment(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'payment', id],
    enabled: Boolean(id),
    queryFn: async () => supplierPaymentDetailSchema.parse((await api.get(`/supplier-payments/${id}`)).data),
  })
}

export function useSupplierAdjustment(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'adjustment', id],
    enabled: Boolean(id),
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

export function useCancelSupplierPayment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => supplierPaymentDetailSchema.parse((await api.post(`/supplier-payments/${id}/cancel`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCreateDebtAdjustment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierDebtAdjustmentInput) =>
      supplierDebtAdjustmentDetailSchema.parse((await api.post('/supplier-debt-adjustments', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCancelDebtAdjustment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      supplierDebtAdjustmentDetailSchema.parse((await api.post(`/supplier-debt-adjustments/${id}/cancel`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
