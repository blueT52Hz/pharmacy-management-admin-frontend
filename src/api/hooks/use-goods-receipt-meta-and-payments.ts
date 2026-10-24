import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  goodsReceiptPaymentRowSchema,
  goodsReceiptWithLinesSchema,
  type UpdateGoodsReceiptMetaInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import {
  beListReceiptPayments, beListReceivers, beUpdateReceiptMeta, beUpdateReceiptPayment,
} from './goods-receipts-be-api'

/**
 * Hook phụ của phiếu nhập: thanh toán, lịch sử thanh toán, sửa thông tin phiếu đã nhập, người nhập.
 * (Tách khỏi use-goods-receipts để file < 200 dòng; use-goods-receipts re-export nên import cũ vẫn chạy.)
 */
const KEY = ['goods-receipts']
/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/**
 * Cập nhật TỔNG đã trả NCC của một phiếu đã nhập (`PATCH /:id/payment`, chỉ chế độ BE). Tăng → BE tự lập phiếu
 * chi phần chênh (sổ nợ + lịch sử thanh toán đổi); giảm → BE từ chối (phải huỷ phiếu chi).
 */
export function useUpdateGoodsReceiptPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, paidAmount }: { id: string; paidAmount: number }) => {
      if (!isRealDomain('goods-receipt')) throw new Error('Chức năng này chỉ có khi nối BE thật')
      return (await beUpdateReceiptPayment(id, paidAmount)).view
    },
    onSuccess: () => {
      for (const k of ['goods-receipts', 'suppliers', 'supplier-debt']) void qc.invalidateQueries({ queryKey: [k] })
    },
    onError: handledByCaller,
  })
}

/** Tab Lịch sử thanh toán (cần supplier-debt:read). BE: từng lần trả của phiếu, kể cả phiếu chi đã huỷ. */
export function useGoodsReceiptPayments(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'payments', id],
    enabled,
    queryFn: async () =>
      isRealDomain('goods-receipt')
        ? beListReceiptPayments(id)
        : z.array(goodsReceiptPaymentRowSchema).parse((await api.get(`/goods-receipts/${id}/payments`)).data),
  })
}

/** Phiếu đã nhập: sửa Người nhập / Ngày nhập / Ghi chú (không đổi tồn kho, giá vốn, công nợ). */
export function useUpdateGoodsReceiptMeta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateGoodsReceiptMetaInput }) =>
      isRealDomain('goods-receipt')
        ? (await beUpdateReceiptMeta(id, input)).view
        : goodsReceiptWithLinesSchema.parse((await api.patch(`/goods-receipts/${id}/meta`, input)).data),
    onSuccess: () => {
      for (const k of ['goods-receipts', 'suppliers', 'supplier-debt']) void qc.invalidateQueries({ queryKey: [k] })
    },
    onError: handledByCaller,
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên chi nhánh để chọn "Người nhập" (BE: `GET /goods-receipt/receivers`). */
export function useGoodsReceiptStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId],
    enabled: Boolean(branchId),
    staleTime: 60_000,
    queryFn: async () =>
      isRealDomain('goods-receipt')
        ? beListReceivers(branchId!)
        : staffSchema.parse((await api.get('/goods-receipts/staff', { params: { branchId } })).data),
  })
}
