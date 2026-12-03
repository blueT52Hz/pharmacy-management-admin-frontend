import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { InteractionOverrideInput, PaymentMethod, SalePrescription, SalesOrderDetail } from '@/api/contract'
import {
  useCancelDraftSalesOrder,
  useCompleteSalesOrder,
  useCreateSalesOrder,
  useReplaceSalesOrderItems,
  wasAlreadyPaid,
} from '@/api/hooks/use-sales-orders'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore, type BePendingOrder } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { computeCartSubtotal } from './cart-subtotal'
import { dropRejectedApprovals, sameOverride } from './interaction-approvals'
import { toBeOrderHealthRecords } from '@/api/adapters/be-order-health-payload'
import { useHealthRecords } from '@/api/hooks/use-health-records'
import { needsHealthConsent } from '@/features/customers/components/health-record-utils'
import { useCartCompliance } from './use-cart-compliance'
import { usePosHealthContext } from './use-pos-health-context'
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

/** Đơn PENDING đã tạo (đang giữ hàng) — lưu theo tab trong cart-store. */
type Pending = BePendingOrder

const REPLACE_REASON = 'Thu ngân sửa giỏ — lập đơn mới'

/**
 * Checkout BE: tạo đơn PENDING (giữ hàng) → thu tiền (design Phần B bước 1–6).
 * - R7: giỏ đổi sau khi có đơn PENDING → chỉ đổi dòng/đơn thuốc/giảm giá/ghi đè thì thay dòng đơn cũ
 *   (`PUT /order/:id/items`, giữ mã đơn); đổi chi nhánh/khách/ghi chú/bảng giá (BE không sửa được) → huỷ cũ, tạo mới.
 * - 1700 (thiếu hàng) khi lập/thay dòng → `onInsufficientStock` để giỏ xem trước lô lại, tô đỏ dòng thiếu.
 * - R8: tổng BE ≠ tạm tính → dừng, người bán bấm lại mới thu.
 * - Thu lỗi → giữ PENDING, cho thử lại hoặc huỷ; 1701 → đơn đã hết hạn/bị huỷ, bỏ pending.
 */
export function useBeCheckout({
  interactionOverride,
  onSuccess,
  onExpired,
  onInsufficientStock,
}: {
  /** Ghi đè cảnh báo tương tác major — BE lưu vào đơn (`interactionOverride`). */
  interactionOverride?: InteractionOverrideInput
  onSuccess: (order: SalesOrderDetail) => void
  /** 1701 + đơn đã hết hạn/bị huỷ: caller đóng hộp (pending đã bỏ). */
  onExpired?: (code: string) => void
  /** 1700 khi lập/thay dòng đơn: tồn BE đã đổi so với xem trước — caller chạy lại xem trước lô. */
  onInsufficientStock?: () => void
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
  const replaceItems = useReplaceSalesOrderItems()
  // Đơn đang giữ hàng của TAB đang mở (đổi tab → đơn của tab kia; "Mở vào giỏ" nạp sẵn vào đây).
  const pending = useCartStore((s) => s.bePending) ?? null
  const setPending = (p: Pending | null) => useCartStore.getState().patch({ bePending: p ?? undefined })
  const [failure, setFailure] = useState<BeCheckoutFailure | null>(null)
  const [busy, setBusy] = useState(false)
  // Bệnh sử đã có của khách (cùng query với khối khai bệnh sử) - để biết có cần hỏi đồng ý hay không.
  const { customerId: healthCustomerId, lookupPhone } = usePosHealthContext()
  const { data: healthRecords } = useHealthRecords(healthCustomerId, lookupPhone)

  // Bản khai trong đơn chỉ đi cùng lúc LẬP đơn (PUT items không nhận bệnh sử): còn bản chưa gửi thì không dùng lại /
  // thay dòng đơn cũ, mà huỷ đơn cũ và lập đơn mới kèm bản khai. Bản đã gửi đã bị xoá khỏi giỏ nên không khai lặp.
  const hasUnsentDrafts = () => (cart.healthDrafts ?? []).some((d) => d.forWhom.trim() || d.content.trim())

  /**
   * Kiểm bản khai CỤC BỘ trước khi huỷ/thay đơn cũ (đơn cũ đang giữ hàng, không được huỷ rồi mới phát hiện lỗi).
   * Dùng đúng builder của payload (`toBeOrderHealthRecords`) và đúng luật đồng ý của khối khai bệnh sử. Trả true khi hợp lệ.
   */
  const validateUnsentDrafts = (): boolean => {
    try {
      const records = toBeOrderHealthRecords(cart.healthDrafts)
      if (records.length > 0 && needsHealthConsent(healthRecords) && !cart.healthConsent) {
        setFailure({ message: 'Cần tích đồng ý lưu thông tin sức khoẻ trước khi thanh toán' })
        return false
      }
      return true
    } catch (error) {
      setFailure({ message: error instanceof Error ? error.message : 'Bản khai bệnh sử không hợp lệ' })
      return false
    }
  }

  const matches = (p: Pending, f: BeCheckoutFields) =>
    !hasUnsentDrafts() &&
    p.snap.branchId === branchId &&
    p.snap.lines === cart.lines &&
    p.snap.customerId === cart.customerId &&
    p.snap.note === cart.note &&
    p.snap.rxCode === f.prescription?.code &&
    p.snap.rxDoctor === f.prescription?.doctorName &&
    p.snap.discount === f.discount &&
    sameOverride(p.snap.override, interactionOverride) &&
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

  /** Giỏ hiện tại — lưu cùng đơn PENDING để biết lần bấm sau còn khớp không. */
  const snapOf = (f: BeCheckoutFields, branch: string): Pending['snap'] => ({
    branchId: branch,
    lines: cart.lines,
    customerId: cart.customerId,
    note: cart.note,
    rxCode: f.prescription?.code,
    rxDoctor: f.prescription?.doctorName,
    discount: f.discount,
    override: interactionOverride,
    priceBookId: cart.priceBookId,
  })

  /** BE chỉ thay được dòng, đơn thuốc, giảm giá, ghi đè; chi nhánh/khách/ghi chú/bảng giá đổi thì phải lập đơn mới. */
  const replaceable = (p: Pending) =>
    !hasUnsentDrafts() &&
    p.snap.branchId === branchId &&
    p.snap.customerId === cart.customerId &&
    p.snap.note === cart.note &&
    p.snap.priceBookId === cart.priceBookId

  /** R8: giá BE đổi so với tạm tính (trừ giảm giá) → dừng; lần bấm sau khớp pending nên đi thẳng bước thu. */
  const stopIfPriceChanged = (total: number, f: BeCheckoutFields) => {
    const expected = computeCartSubtotal(cart.lines, drugById, book) - f.discount
    if (Math.round(total) === Math.round(expected)) return false
    setFailure({
      message: `Giá BE đã đổi: tổng ${formatMoney(total)} (tạm tính ${formatMoney(expected)}) — bấm THANH TOÁN lần nữa để thu`,
      code: 'PRICE_CHANGED',
    })
    return true
  }

  /** Lỗi lập/thay dòng đơn: 1700/1801/1602/1706/1802 (nguyên câu BE) hoặc lỗi nhập liệu cục bộ (Error thường). */
  const reportOrderError = (error: unknown, fallback: string) => {
    const code = getApiError(error)?.code
    // 1802: bảng giá vừa hết hiệu lực/bị tắt/xoá → về Bảng giá chung, giỏ tính lại giá, người bán xem rồi bấm lại.
    if (code === 'PRICE_BOOK_UNAVAILABLE') {
      cart.setPriceBookId(undefined)
      queryClient.invalidateQueries({ queryKey: ['price-books', 'applicable'] })
      toast.warning('Bảng giá không còn áp dụng — đã chuyển về Bảng giá chung, kiểm tra lại giỏ rồi hoàn tất')
    }
    // 1805: phiếu duyệt hết hạn/không còn hợp lệ → bỏ phiếu hỏng của hoá đơn, các cặp đó về "chưa duyệt".
    if (code === 'INTERACTION_APPROVAL_INVALID') {
      cart.patch({ interactionApprovals: dropRejectedApprovals(useCartStore.getState().interactionApprovals ?? []) })
    }
    // 1700: xem trước đang hiển thị là số cũ → chạy lại để tô đỏ dòng thiếu và khoá nút Thanh toán.
    if (code === 'INSUFFICIENT_STOCK') onInsufficientStock?.()
    setFailure({
      message: getApiError(error)?.message ?? (error instanceof Error ? error.message : fallback),
      code,
    })
  }

  /** Huỷ đơn PENDING cũ trước khi lập mới (1701 = đã hết hạn thì bỏ qua). Trả false khi huỷ lỗi. */
  const dropPending = async (p: Pending) => {
    try {
      await cancelOrder.mutateAsync({ id: p.id, reason: REPLACE_REASON })
    } catch (error) {
      if (getApiError(error)?.code !== 'INVALID_DOCUMENT_STATE') {
        setFailure({ message: getApiError(error)?.message ?? 'Không huỷ được đơn cũ giữ hàng' })
        return false
      }
    }
    setPending(null)
    return true
  }

  /**
   * Thay dòng đơn PENDING theo giỏ hiện tại. Trả đơn đã cập nhật; `'expired'` khi đơn đã bị huỷ/thu (1701 → lập mới);
   * null khi lỗi khác (BE giữ nguyên dòng cũ, pending giữ nguyên để bấm lại) hoặc giá BE lệch tạm tính.
   */
  const replacePending = async (
    p: Pending,
    f: BeCheckoutFields,
    branch: string
  ): Promise<Pending | 'expired' | null> => {
    try {
      const updated = await replaceItems.mutateAsync({
        id: p.id,
        input: { lines: cart.lines, interactionOverride, prescription: f.prescription },
      })
      const next: Pending = { id: p.id, code: p.code, snap: snapOf(f, branch) }
      setPending(next)
      return stopIfPriceChanged(updated.total, f) ? null : next
    } catch (error) {
      if (getApiError(error)?.code === 'INVALID_DOCUMENT_STATE') {
        setPending(null)
        return 'expired'
      }
      reportOrderError(error, 'Không cập nhật được đơn')
      return null
    }
  }

  /** Tạo đơn PENDING mới. Trả null khi lỗi hoặc giá BE lệch tạm tính (đơn vẫn được nhớ). */
  const createPending = async (f: BeCheckoutFields, branch: string): Promise<Pending | null> => {
    // Giỏ có khách mà không đọc được thông tin khách (cache phiên mất) → không lập đơn khách lẻ ngầm.
    if (cart.customerId && !customer) {
      setFailure({ message: 'Chọn lại khách hàng' })
      return null
    }
    try {
      const created = await createOrder.mutateAsync({
        branchId: branch,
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
        // Bệnh sử khai trong đơn đi cùng đơn (một transaction ở BE); không khai thì không gửi gì.
        healthRecords: cart.healthDrafts,
        healthConsent: cart.healthConsent,
      })
      // Bản khai đã lưu cùng đơn: xoá khỏi giỏ để các lần lập/thay đơn sau không khai lặp, làm mới bệnh sử khách.
      if (cart.healthDrafts?.length) {
        useCartStore.getState().patch({ healthDrafts: undefined, healthConsent: undefined })
        queryClient.invalidateQueries({ queryKey: ['health-records'] })
      }
      const next: Pending = { id: created.id, code: created.code, snap: snapOf(f, branch) }
      setPending(next)
      return stopIfPriceChanged(created.total, f) ? null : next
    } catch (error) {
      reportOrderError(error, 'Không tạo được đơn')
      return null
    }
  }

  /** Tạo đơn PENDING (dùng lại / thay dòng đơn cũ) rồi thu tiền. Trả true khi bán xong. */
  const confirm = async (f: BeCheckoutFields): Promise<boolean> => {
    if (!branchId) return false
    setFailure(null)
    setBusy(true)
    try {
      // Còn bản khai chưa gửi: kiểm trước khi đụng tới đơn PENDING cũ (huỷ đơn sẽ nhả giữ hàng).
      if (hasUnsentDrafts() && !validateUnsentDrafts()) return false
      let current: Pending | null = null
      if (pending && matches(pending, f)) current = pending
      else if (pending && replaceable(pending)) {
        const replaced = await replacePending(pending, f, branchId)
        if (replaced === null) return false
        if (replaced !== 'expired') current = replaced
      } else if (pending && !(await dropPending(pending))) return false
      current ??= await createPending(f, branchId)
      if (!current) return false
      return await pay(current, f, cart.paymentMethod)
    } finally {
      setBusy(false)
    }
  }

  /** Thử thu lại đơn PENDING hiện có (sửa mã GD khi 1601). Không có pending / giỏ đã đổi → như confirm (R7). */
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
