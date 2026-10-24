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
import { isRealDomain } from '@/api/real-domains'
import {
  beBranchDebt, beCancelDebtAdjustment, beCancelSupplierPayment, beCreateDebtAdjustment, beCreateSupplierPayment,
  beGetDebtAdjustment, beGetSupplierPayment, beOpenReceipts, beSupplierLedger, beSupplierLedgerAll,
} from './supplier-debt-be-api'

const KEY = ['supplier-debt']

/** Công nợ chế độ BE bật theo domain `goods-receipt` (phiếu nhập BE là nguồn công nợ; không thêm domain riêng). */
const beDebt = () => isRealDomain('goods-receipt')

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

/** Toàn bộ sổ nợ (mới nhất trước) — cho Xuất file công nợ. */
export async function fetchSupplierLedgerAll(supplierId: string): Promise<SupplierLedgerRow[]> {
  if (beDebt()) return beSupplierLedgerAll(supplierId)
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

/**
 * Nợ của chi nhánh đang chọn (chỉ chế độ BE) cho dialog Điều chỉnh. Mock: tắt (dùng `currentDebt` của dòng NCC).
 * `gcTime: 0` + luôn tải lại khi mở dialog để số hiện = số sẽ gửi làm `expectedDebtBefore`.
 */
export function useBranchDebt(supplierId: string, branchId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'branch-debt', supplierId, branchId],
    enabled: enabled && beDebt() && Boolean(branchId),
    gcTime: 0,
    staleTime: 0,
    queryFn: () => beBranchDebt(supplierId, branchId!),
  })
}

/** Chi tiết phiếu chi (TTPN) — mở từ dòng sổ nợ. */
export function useSupplierPayment(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'payment', id],
    enabled: Boolean(id),
    queryFn: async () =>
      beDebt()
        ? supplierPaymentDetailSchema.parse(await beGetSupplierPayment(id!))
        : supplierPaymentDetailSchema.parse((await api.get(`/supplier-payments/${id}`)).data),
  })
}

/** Chi tiết phiếu điều chỉnh nợ (DCN). */
export function useSupplierAdjustment(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'adjustment', id],
    enabled: Boolean(id),
    queryFn: async () =>
      beDebt()
        ? supplierDebtAdjustmentDetailSchema.parse(await beGetDebtAdjustment(id!))
        : supplierDebtAdjustmentDetailSchema.parse((await api.get(`/supplier-debt-adjustments/${id}`)).data),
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
      beDebt()
        ? supplierPaymentDetailSchema.parse(await beCreateSupplierPayment(input))
        : supplierPaymentDetailSchema.parse((await api.post('/supplier-payments', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCancelSupplierPayment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      beDebt()
        ? supplierPaymentDetailSchema.parse(await beCancelSupplierPayment(id))
        : supplierPaymentDetailSchema.parse((await api.post(`/supplier-payments/${id}/cancel`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCreateDebtAdjustment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierDebtAdjustmentInput) =>
      beDebt()
        ? supplierDebtAdjustmentDetailSchema.parse(await beCreateDebtAdjustment(input))
        : supplierDebtAdjustmentDetailSchema.parse((await api.post('/supplier-debt-adjustments', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCancelDebtAdjustment() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      beDebt()
        ? supplierDebtAdjustmentDetailSchema.parse(await beCancelDebtAdjustment(id))
        : supplierDebtAdjustmentDetailSchema.parse((await api.post(`/supplier-debt-adjustments/${id}/cancel`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
