import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { CreateSalesOrderInput, InteractionOverrideInput, SalesOrderDetail } from '@/api/contract'
import {
  useCompleteSalesOrder,
  useCreateSalesOrder,
} from '@/api/hooks/use-sales-orders'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { useBeCheckout, type BeCheckoutFields } from './use-be-checkout'

/** Hoá đơn nháp đã tạo ở bước 1, kèm giỏ lúc tạo để biết còn khớp giỏ hiện tại không. */
type Draft = {
  id: string
  code: string
  tabId: number
  cart: Omit<CreateSalesOrderInput, 'branchId'>
}

export type CheckoutFailure = { message: string; draftCode?: string; code?: string }

type Options = {
  /** Ghi đè cảnh báo major đã được xác thực mật khẩu — gắn vào hoá đơn. */
  interactionOverride?: InteractionOverrideInput
  onCompleted: (order: SalesOrderDetail) => void
  /** BE: chuyển khoản về cho đơn lập theo giỏ cũ (giỏ được giữ). */
  onPaidKeptCart?: (order: SalesOrderDetail) => void
  /** BE báo thiếu hàng (1700) khi lập/thay dòng đơn — chạy lại xem trước lô cho giỏ. */
  onInsufficientStock?: () => void
}

/** Trường BE lấy từ hoá đơn đang mở (mã giao dịch, đơn thuốc) + số tiền giảm đã quy đổi. */
const beFields = (discount: number): BeCheckoutFields => {
  const cart = useCartStore.getState()
  return { transactionCode: cart.transactionCode ?? '', prescription: cart.prescription, discount }
}

/**
 * Thanh toán 2 bước: tạo nháp → hoàn tất (trừ kho FEFO). Lỗi ở bước 2 không mất
 * dữ liệu: nháp còn đó, bấm THANH TOÁN lại sẽ dùng lại đúng nháp ấy.
 * Chế độ BE (`sales-order` thật): tạo đơn PENDING giữ hàng → thu tiền (useBeCheckout);
 * thu lỗi thì còn `pending` để thử thu lại hoặc huỷ đơn.
 */
export function useCheckout({ interactionOverride, onCompleted, onPaidKeptCart, onInsufficientStock }: Options) {
  const beMode = isRealDomain('sales-order')
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const queryClient = useQueryClient()
  const createOrder = useCreateSalesOrder()
  const completeOrder = useCompleteSalesOrder()
  const be = useBeCheckout({ interactionOverride, onSuccess: onCompleted, onPaidKeptCart, onInsufficientStock })
  const [failure, setFailure] = useState<CheckoutFailure | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)

  /**
   * `paidAmount`: tiền khách đưa (thiếu so với tổng → ghi nợ khách).
   * `discount`: số tiền giảm thực tế (đã quy đổi nếu giảm theo %).
   */
  const pay = async ({ paidAmount, discount }: { paidAmount: number; discount: number }) => {
    if (beMode) return be.busy ? false : be.confirm(beFields(discount))
    const cart = useCartStore.getState()
    if (!branchId || busy) return false
    const snapshot: Draft['cart'] = {
      paidAmount,
      discount,
      payments: cart.payments,
      prescription: cart.prescription,
      sellerId: cart.sellerId,
      channel: cart.channel,
      lines: cart.lines,
      customerId: cart.customerId,
      paymentMethod: cart.paymentMethod,
      note: cart.note,
      priceBookId: cart.priceBookId,
      interactionOverride,
    }
    // Nháp cũ chỉ dùng lại được khi cùng tab và giỏ không đổi gì kể từ lúc tạo.
    const reusable =
      draft &&
      draft.tabId === cart.activeTabId &&
      (Object.keys(snapshot) as (keyof Draft['cart'])[]).every(
        (k) => draft.cart[k] === snapshot[k]
      )

    setFailure(null)
    setBusy(true)
    try {
      let current = reusable ? draft : null
      if (!current) {
        try {
          const created = await createOrder.mutateAsync({ branchId, ...snapshot })
          current = { id: created.id, code: created.code, tabId: cart.activeTabId, cart: snapshot }
          setDraft(current)
        } catch (error) {
          const apiError = getApiError(error)
          // Bảng giá vừa hết hiệu lực/bị tắt: về Bảng giá chung, giỏ tính lại giá, người bán xem rồi bấm lại.
          if (apiError?.code === 'PRICE_BOOK_UNAVAILABLE') {
            cart.setPriceBookId(undefined)
            queryClient.invalidateQueries({ queryKey: ['price-books', 'applicable'] })
            toast.warning('Bảng giá không còn áp dụng - đã chuyển về Bảng giá chung, kiểm tra lại giỏ rồi thanh toán')
          }
          setFailure({ message: apiError?.message ?? 'Không tạo được hoá đơn', code: apiError?.code })
          return false
        }
      }

      try {
        const done = await completeOrder.mutateAsync(current.id)
        toast.success(`Đã bán xong hoá đơn ${done.code}`)
        setDraft(null)
        useCartStore.getState().clear()
        // Bối cảnh bệnh nhân (dữ liệu sức khoẻ) bị xoá CÙNG LÚC với giỏ.
        usePatientContextStore.getState().reset()
        onCompleted(done)
        return true
      } catch (error) {
        const apiError = getApiError(error)
        setFailure({
          // INSUFFICIENT_STOCK: nguyên văn server — đã nêu thuốc nào, cần/còn bao nhiêu.
          message: apiError?.message ?? 'Không hoàn tất được hoá đơn',
          code: apiError?.code,
          draftCode: current.code,
        })
        return false
      }
    } finally {
      setBusy(false)
    }
  }

  if (beMode) {
    return {
      pay,
      busy: be.busy,
      failure: be.failure ?? null,
      clearFailure: be.resetFailure,
      /** Đơn BE đang giữ hàng sau khi thu lỗi. */
      pending: be.pending,
      retryPay: (discount: number) => be.retryPay(beFields(discount)),
      cancelPending: be.cancelPending,
      qr: be.qr,
      confirmTransfer: be.confirmTransfer,
      closeQr: be.closeQr,
    }
  }
  return {
    pay,
    busy,
    failure,
    clearFailure: () => setFailure(null),
    pending: undefined,
    retryPay: undefined,
    cancelPending: undefined,
    qr: undefined,
    confirmTransfer: undefined,
    closeQr: undefined,
  }
}

export type PosCheckout = ReturnType<typeof useCheckout>
