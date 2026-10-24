import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { InteractionOverrideInput, SalesOrderDetail } from '@/api/contract'
import {
  useCompleteSalesOrder,
  useCreateSalesOrder,
} from '@/api/hooks/use-sales-orders'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'

/** Hoá đơn nháp đã tạo ở bước 1, kèm giỏ lúc tạo để biết còn khớp giỏ hiện tại không. */
type Draft = {
  id: string
  code: string
  cart: Pick<
    ReturnType<typeof useCartStore.getState>,
    'lines' | 'customerId' | 'discount' | 'paymentMethod' | 'note' | 'priceBookId'
  > & { interactionOverride?: InteractionOverrideInput }
}

export type MockCheckoutFailure = { message: string; draftCode?: string; code?: string }

type Options = {
  interactionOverride?: InteractionOverrideInput
  /** Gọi sau khi bán xong (đã xoá giỏ + bối cảnh bệnh nhân) để dialog đóng và báo POS. */
  onSuccess: (order: SalesOrderDetail) => void
}

/**
 * Luồng checkout mock (không đổi so với bản cũ trong checkout-dialog): tạo nháp → hoàn tất.
 * Lỗi bước 2 giữ nguyên nháp để bấm lại không đẻ nháp thứ hai.
 */
export function useMockCheckout({ interactionOverride, onSuccess }: Options) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const cart = useCartStore()
  const queryClient = useQueryClient()
  const createOrder = useCreateSalesOrder()
  const completeOrder = useCompleteSalesOrder()
  const [failure, setFailure] = useState<MockCheckoutFailure | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)

  /** Nháp cũ chỉ dùng lại được khi giỏ không đổi gì kể từ lúc tạo. */
  const draftMatchesCart = (d: Draft | null): d is Draft =>
    !!d &&
    d.cart.lines === cart.lines &&
    d.cart.customerId === cart.customerId &&
    d.cart.discount === cart.discount &&
    d.cart.paymentMethod === cart.paymentMethod &&
    d.cart.note === cart.note &&
    d.cart.priceBookId === cart.priceBookId &&
    d.cart.interactionOverride === interactionOverride

  const confirm = async () => {
    if (!branchId) return
    setFailure(null)
    setBusy(true)
    try {
      // Bước 1: tạo nháp (bỏ qua nếu đã tạo cho đúng giỏ này ở lần bấm trước,
      // tránh đẻ thêm một nháp thứ hai khi bấm lại sau lỗi).
      let current = draftMatchesCart(draft) ? draft : null
      if (!current) {
        try {
          const created = await createOrder.mutateAsync({
            branchId,
            customerId: cart.customerId,
            paymentMethod: cart.paymentMethod,
            discount: cart.discount,
            note: cart.note,
            priceBookId: cart.priceBookId,
            lines: cart.lines,
            interactionOverride,
          })
          current = {
            id: created.id,
            code: created.code,
            cart: {
              lines: cart.lines,
              customerId: cart.customerId,
              discount: cart.discount,
              paymentMethod: cart.paymentMethod,
              note: cart.note,
              priceBookId: cart.priceBookId,
              interactionOverride,
            },
          }
          setDraft(current)
        } catch (error) {
          // Bảng giá vừa hết hiệu lực/bị tắt: về Bảng giá chung, giỏ tính lại giá, người bán xem rồi bấm lại.
          if (getApiError(error)?.code === 'PRICE_BOOK_UNAVAILABLE') {
            cart.setPriceBookId(undefined)
            // Làm mới danh sách bảng áp dụng để bảng vừa hết hiệu lực biến khỏi ô chọn.
            queryClient.invalidateQueries({ queryKey: ['price-books', 'applicable'] })
            toast.warning('Bảng giá không còn áp dụng — đã chuyển về Bảng giá chung, kiểm tra lại giỏ rồi hoàn tất')
          }
          setFailure({
            message: getApiError(error)?.message ?? 'Không tạo được hoá đơn',
            code: getApiError(error)?.code,
          })
          return
        }
      }

      // Bước 2: hoàn tất (trừ tồn theo FEFO). Lỗi ở đây KHÔNG mất dữ liệu:
      // hoá đơn còn ở trạng thái nháp.
      try {
        const done = await completeOrder.mutateAsync(current.id)
        toast.success(`Đã bán xong hoá đơn ${done.code}`)
        setDraft(null)
        setFailure(null)
        cart.clear()
        // Bối cảnh bệnh nhân (dữ liệu sức khoẻ) bị xoá CÙNG LÚC với giỏ.
        usePatientContextStore.getState().reset()
        onSuccess(done)
      } catch (error) {
        const apiError = getApiError(error)
        setFailure({
          // INSUFFICIENT_STOCK: nguyên văn server — đã nêu thuốc nào, cần/còn bao nhiêu.
          message: apiError?.message ?? 'Không hoàn tất được hoá đơn',
          code: apiError?.code,
          draftCode: current.code,
        })
      }
    } finally {
      setBusy(false)
    }
  }

  return { failure, busy, confirm, resetFailure: () => setFailure(null) }
}
