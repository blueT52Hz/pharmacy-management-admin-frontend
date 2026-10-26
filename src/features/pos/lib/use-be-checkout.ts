import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { InteractionOverrideInput, PaymentMethod, SalePrescription, SalesOrderDetail } from '@/api/contract'
import {
  useCancelDraftSalesOrder,
  useCompleteSalesOrder,
  useCreateSalesOrder,
  wasAlreadyPaid,
} from '@/api/hooks/use-sales-orders'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore, type CartLine } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { computeCartSubtotal } from './cart-subtotal'
import { useCartCompliance } from './use-cart-compliance'
import { useSelectedPriceBook } from './use-selected-price-book'

/**
 * Trường nhập riêng của checkout BE. `prescription` = ô "Bán thuốc theo đơn" (BE nhận mã đơn + bác sĩ).
 * `discount`: số tiền giảm thực tế (đã quy đổi nếu giảm theo %).
 */
export type BeCheckoutFields = {
  transactionCode: string
  prescription?: SalePrescription
  discount: number
}

export type BeCheckoutFailure = { message: string; code?: string }

/** Đơn PENDING đã tạo (đang giữ hàng) + giỏ lúc tạo để biết còn khớp giỏ hiện tại không (R7). */
type Pending = {
  id: string
  code: string
  snap: {
    branchId: string; lines: CartLine[]; customerId?: string; note?: string; rxCode?: string; rxDoctor?: string
    discount: number; override?: InteractionOverrideInput; priceBookId?: string
  }
}

const REPLACE_REASON = 'Thu ngân sửa giỏ — lập đơn mới'

/**
 * Checkout BE: tạo đơn PENDING (giữ hàng) → thu tiền (design Phần B bước 1–6).
 * - R7: giỏ đổi sau khi có đơn PENDING → huỷ đơn cũ rồi tạo mới.
 * - R8: tổng BE ≠ tạm tính → dừng, người bán bấm lại mới thu.
 * - Thu lỗi → giữ PENDING, cho thử lại hoặc huỷ; 1701 → đơn đã hết hạn/bị huỷ, bỏ pending.
 */
export function useBeCheckout({
  interactionOverride,
  onSuccess,
  onExpired,
}: {
  /** Ghi đè cảnh báo tương tác major — BE lưu vào đơn (`interactionOverride`). */
  interactionOverride?: InteractionOverrideInput
  onSuccess: (order: SalesOrderDetail) => void
  /** 1701 + đơn đã hết hạn/bị huỷ: caller đóng hộp (pending đã bỏ). */
  onExpired?: (code: string) => void
}) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const cart = useCartStore()
  const { drugById } = useDrugCatalog()
  const { customer } = useCartCompliance()
  const book = useSelectedPriceBook()
  const queryClient = useQueryClient()
  const createOrder = useCreateSalesOrder()
  const completeOrder = useCompleteSalesOrder()
  const cancelOrder = useCancelDraftSalesOrder()
  const [pending, setPending] = useState<Pending | null>(null)
  const [failure, setFailure] = useState<BeCheckoutFailure | null>(null)
  const [busy, setBusy] = useState(false)

  const matches = (p: Pending, f: BeCheckoutFields) =>
    p.snap.branchId === branchId &&
    p.snap.lines === cart.lines &&
    p.snap.customerId === cart.customerId &&
    p.snap.note === cart.note &&
    p.snap.rxCode === f.prescription?.code &&
    p.snap.rxDoctor === f.prescription?.doctorName &&
    p.snap.discount === f.discount &&
    p.snap.override === interactionOverride &&
    p.snap.priceBookId === cart.priceBookId

  /** Thu tiền đơn PENDING. Trả true khi xong (đã xoá giỏ, báo POS). */
  const pay = async (p: Pending, f: BeCheckoutFields, method: PaymentMethod): Promise<boolean> => {
    try {
      const done = await completeOrder.mutateAsync({
        id: p.id,
        paymentMethod: method,
        transactionCode: method !== 'cash' ? f.transactionCode.trim() || undefined : undefined,
        customerId: cart.customerId,
      })
      toast.success(wasAlreadyPaid(done) ? `Đơn ${done.code} đã được thu` : `Đã bán xong hoá đơn ${done.code}`)
      setPending(null)
      setFailure(null)
      cart.clear()
      // Bối cảnh bệnh nhân (dữ liệu sức khoẻ) bị xoá CÙNG LÚC với giỏ.
      usePatientContextStore.getState().reset()
      onSuccess(done)
      return true
    } catch (error) {
      const api = getApiError(error)
      if (api?.code === 'INVALID_DOCUMENT_STATE') {
        // 1701: hook đã đọc lại (COMPLETED → thành công ở trên) + hoàn tồn mock nếu bị huỷ (job 30') → bỏ pending, đóng hộp.
        setPending(null)
        setFailure(null)
        toast.error(`Đơn ${p.code} đã hết hạn/bị huỷ — bấm thanh toán để lập đơn mới`)
        onExpired?.(p.code)
        return false
      }
      const message =
        api?.code === 'BATCH_NOT_AVAILABLE'
          ? `${api.message} — lô đang giữ bị khoá/hết hạn, huỷ đơn rồi lập lại`
          : (api?.message ?? 'Không thu được tiền')
      setFailure({ message, code: api?.code })
      return false
    }
  }

  /** Tạo đơn PENDING (hoặc dùng lại) rồi thu tiền. Trả true khi bán xong. */
  const confirm = async (f: BeCheckoutFields): Promise<boolean> => {
    if (!branchId) return false
    setFailure(null)
    setBusy(true)
    try {
      let current = pending && matches(pending, f) ? pending : null
      if (pending && !current) {
        // R7: giỏ đã đổi → huỷ đơn cũ (1701 = đã hết hạn thì bỏ qua) trước khi tạo mới.
        try {
          await cancelOrder.mutateAsync({ id: pending.id, reason: REPLACE_REASON })
        } catch (error) {
          if (getApiError(error)?.code !== 'INVALID_DOCUMENT_STATE') {
            setFailure({ message: getApiError(error)?.message ?? 'Không huỷ được đơn cũ giữ hàng' })
            return false
          }
        }
        setPending(null)
      }
      if (!current) {
        try {
          const created = await createOrder.mutateAsync({
            branchId,
            // Khách mock ≠ khách BE: gửi SĐT thô (adapter chuẩn hoá) + tên; khách không SĐT = khách lẻ.
            customerPhone: customer?.phone?.trim() || undefined,
            customerName: customer?.name,
            paymentMethod: cart.paymentMethod,
            discount: f.discount,
            interactionOverride,
            note: cart.note,
            priceBookId: cart.priceBookId,
            // Adapter đổi doctorName → prescriberName, thiếu mã đơn thì báo lỗi tiếng Việt.
            prescription: f.prescription,
            lines: cart.lines,
          })
          current = {
            id: created.id,
            code: created.code,
            snap: {
              branchId,
              lines: cart.lines,
              customerId: cart.customerId,
              note: cart.note,
              rxCode: f.prescription?.code,
              rxDoctor: f.prescription?.doctorName,
              discount: f.discount,
              override: interactionOverride,
              priceBookId: cart.priceBookId,
            },
          }
          setPending(current)
          // R8: giá BE đổi so với tạm tính (trừ giảm giá) → dừng; lần bấm sau khớp pending nên đi thẳng bước thu.
          const expected = computeCartSubtotal(cart.lines, drugById, book) - f.discount
          if (Math.round(created.total) !== Math.round(expected)) {
            setFailure({
              message: `Giá BE đã đổi: tổng ${formatMoney(created.total)} (tạm tính ${formatMoney(expected)}) — bấm THANH TOÁN lần nữa để thu`,
              code: 'PRICE_CHANGED',
            })
            return false
          }
        } catch (error) {
          // 1802: bảng giá vừa hết hiệu lực/bị tắt/xoá → về Bảng giá chung, giỏ tính lại giá, người bán xem rồi bấm lại.
          if (getApiError(error)?.code === 'PRICE_BOOK_UNAVAILABLE') {
            cart.setPriceBookId(undefined)
            queryClient.invalidateQueries({ queryKey: ['price-books', 'applicable'] })
            toast.warning('Bảng giá không còn áp dụng — đã chuyển về Bảng giá chung, kiểm tra lại giỏ rồi hoàn tất')
          }
          // 1700/1801/1602/1706 (nguyên câu BE) hoặc lỗi nhập liệu cục bộ (Error thường).
          setFailure({
            message: getApiError(error)?.message ?? (error instanceof Error ? error.message : 'Không tạo được đơn'),
            code: getApiError(error)?.code,
          })
          return false
        }
      }
      return await pay(current, f, cart.paymentMethod)
    } finally {
      setBusy(false)
    }
  }

  /** Thử thu lại đơn PENDING hiện có (sửa mã GD khi 1601). Không có pending / giỏ đã đổi → như confirm (R7 huỷ cũ, tạo mới). */
  const retryPay = async (f: BeCheckoutFields): Promise<boolean> => {
    if (!pending || !matches(pending, f)) return confirm(f)
    setFailure(null)
    setBusy(true)
    try {
      return await pay(pending, f, cart.paymentMethod)
    } finally {
      setBusy(false)
    }
  }

  /** Huỷ đơn PENDING với lý do (ném lỗi → dialog lý do giữ mở). */
  const cancelPending = async (reason: string) => {
    if (!pending) return
    try {
      await cancelOrder.mutateAsync({ id: pending.id, reason })
      toast.success(`Đã huỷ đơn ${pending.code}, hàng được trả về tồn`)
    } catch (error) {
      // 1701: đơn đã hết hạn/bị huỷ rồi — coi như xong.
      if (getApiError(error)?.code !== 'INVALID_DOCUMENT_STATE') {
        toast.error(getApiError(error)?.message ?? 'Không huỷ được đơn')
        throw error
      }
      toast.info('Đơn đã hết hạn hoặc đã bị huỷ trước đó')
    }
    setPending(null)
    setFailure(null)
  }

  return {
    pending: pending ? { id: pending.id, code: pending.code } : undefined,
    failure: failure ?? undefined,
    busy,
    confirm,
    retryPay,
    cancelPending,
    /** Đóng hộp: xoá alert lỗi cũ, giữ nguyên pending. */
    resetFailure: () => setFailure(null),
  }
}
