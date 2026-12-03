import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { InteractionOverrideInput, PaymentMethod, SalePrescription, SalesOrderDetail } from '@/api/contract'
import {
  checkTransferOrder,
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
import { useSelectedPaymentAccount } from './use-selected-payment-account'
import { useSelectedPriceBook } from './use-selected-price-book'
import { useTransferWatch } from './use-transfer-watch'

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
const MANUAL_TRANSFER_NOTE = 'Xác nhận tay đã nhận chuyển khoản'

/**
 * Giỏ của hoá đơn đang mở còn đúng là giỏ lúc lập đơn không. Đọc thẳng store vì gọi từ callback bất đồng bộ.
 * Không so phiếu duyệt tương tác: phiếu hết hạn không làm hàng trong giỏ khác đi.
 */
function cartStillMatches(p: Pending): boolean {
  const cart = useCartStore.getState()
  return (
    !(cart.healthDrafts ?? []).some((d) => d.forWhom.trim() || d.content.trim()) &&
    p.snap.branchId === useBranchStore.getState().selectedBranchId &&
    p.snap.lines === cart.lines &&
    p.snap.customerId === cart.customerId &&
    p.snap.note === cart.note &&
    p.snap.rxCode === cart.prescription?.code &&
    p.snap.rxDoctor === cart.prescription?.doctorName &&
    p.snap.priceBookId === cart.priceBookId
  )
}

/**
 * Checkout BE: tạo đơn PENDING (giữ hàng) → thu tiền (design Phần B bước 1–6).
 * - R7: giỏ đổi sau khi có đơn PENDING → chỉ đổi dòng/đơn thuốc/giảm giá/ghi đè thì thay dòng đơn cũ
 *   (`PUT /order/:id/items`, giữ mã đơn); đổi chi nhánh/khách/ghi chú/bảng giá (BE không sửa được) → huỷ cũ, tạo mới.
 * - 1700 (thiếu hàng) khi lập/thay dòng → `onInsufficientStock` để giỏ xem trước lô lại, tô đỏ dòng thiếu.
 * - R8: tổng BE ≠ tạm tính → dừng, người bán bấm lại mới thu.
 * - Thu lỗi → giữ PENDING, cho thử lại hoặc huỷ; 1701 → đơn đã hết hạn/bị huỷ, bỏ pending.
 * - Chuyển khoản (PHA-51): lập đơn PENDING rồi hiện mã QR; đơn được thu bởi webhook ngân hàng hoặc nút xác nhận tay.
 */
export function useBeCheckout({
  interactionOverride,
  onSuccess,
  onPaidKeptCart,
  onExpired,
  onInsufficientStock,
}: {
  /** Ghi đè cảnh báo tương tác major — BE lưu vào đơn (`interactionOverride`). */
  interactionOverride?: InteractionOverrideInput
  onSuccess: (order: SalesOrderDetail) => void
  /** Chuyển khoản về cho đơn lập theo giỏ cũ: giỏ được giữ, caller chỉ mở in hoá đơn. */
  onPaidKeptCart?: (order: SalesOrderDetail) => void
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
  const [qrOpen, setQrOpen] = useState(false)
  const transfer = useSelectedPaymentAccount()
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

  /** Đơn đã kết thúc bán: webhook và nút xác nhận tay có thể cùng báo về, chỉ xử lý một lần. */
  const finished = useRef(new Set<string>())

  /** `keepChangedCart`: giỏ đã khác lúc lập đơn thì giữ giỏ, chỉ bỏ đơn chờ (không làm mất hàng đang soạn). */
  const finishSale = (p: Pending, done: SalesOrderDetail, message: string, keepChangedCart: boolean) => {
    if (finished.current.has(p.id)) return
    finished.current.add(p.id)
    const keep = keepChangedCart && !cartStillMatches(p)
    toast.success(message)
    setPending(null)
    setFailure(null)
    setQrOpen(false)
    if (keep) {
      toast.warning(`Đơn ${done.code} đã thu theo giỏ cũ - giỏ hiện tại được giữ lại`)
      onPaidKeptCart?.(done)
      return
    }
    useCartStore.getState().clear()
    // Bối cảnh bệnh nhân (dữ liệu sức khoẻ) bị xoá CÙNG LÚC với giỏ.
    usePatientContextStore.getState().reset()
    onSuccess(done)
  }

  /** Đơn PENDING đã bị huỷ / hết hạn (job 30'): bỏ pending, đóng hộp. */
  const dropExpired = (p: Pending) => {
    setPending(null)
    setFailure(null)
    setQrOpen(false)
    toast.error(`Đơn ${p.code} đã hết hạn/bị huỷ - bấm thanh toán để lập đơn mới`)
    onExpired?.(p.code)
  }

  /** Thu tiền đơn PENDING. Trả true khi xong (đã xoá giỏ, báo POS). */
  const pay = async (p: Pending, f: BeCheckoutFields, method: PaymentMethod, note?: string): Promise<boolean> => {
    try {
      const done = await completeOrder.mutateAsync({
        id: p.id,
        paymentMethod: method,
        transactionCode: method !== 'cash' ? f.transactionCode.trim() || undefined : undefined,
        note,
        customerId: cart.customerId,
      })
      const message = wasAlreadyPaid(done) ? `Đơn ${done.code} đã được thu` : `Đã bán xong hoá đơn ${done.code}`
      finishSale(p, done, message, method === 'transfer')
      return true
    } catch (error) {
      if (finished.current.has(p.id)) return true
      const api = getApiError(error)
      if (api?.code === 'INVALID_DOCUMENT_STATE') {
        // 1701: hook đã đọc lại (COMPLETED → thành công ở trên) + hoàn tồn mock nếu bị huỷ.
        dropExpired(p)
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

  /**
   * Sửa / huỷ đơn PENDING bị 1701: đơn có thể vừa được thu (webhook chuyển khoản, màn Hoá đơn bán). Đã thu thì kết thúc
   * đơn đó và giữ giỏ đang sửa, không được lập đơn mới ngay (khách sẽ trả hai lần). `'closed'` = đã huỷ / hết hạn.
   */
  const resolveClosed = async (p: Pending): Promise<'paid' | 'closed' | 'unknown'> => {
    try {
      const state = await checkTransferOrder(p.id, p.snap.customerId)
      if (state.status === 'COMPLETED') {
        finishSale(p, state.order, `Đơn ${p.code} đã được thu`, true)
        return 'paid'
      }
      if (state.status === 'CLOSED') return 'closed'
    } catch (error) {
      console.warn('[pos] không đọc lại được đơn sau lỗi 1701', error)
    }
    setFailure({ message: `Chưa đọc được trạng thái đơn ${p.code}, thử lại` })
    return 'unknown'
  }

  /** Huỷ đơn PENDING cũ trước khi lập mới (1701 = đã hết hạn thì bỏ qua). Trả false khi huỷ lỗi hoặc đơn đã được thu. */
  const dropPending = async (p: Pending) => {
    try {
      await cancelOrder.mutateAsync({ id: p.id, reason: REPLACE_REASON })
    } catch (error) {
      if (getApiError(error)?.code !== 'INVALID_DOCUMENT_STATE') {
        setFailure({ message: getApiError(error)?.message ?? 'Không huỷ được đơn cũ giữ hàng' })
        return false
      }
      if ((await resolveClosed(p)) !== 'closed') return false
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
        input: {
          lines: cart.lines,
          interactionOverride,
          // Đơn từng có đơn thuốc mà giỏ nay bỏ trống: gửi object rỗng để BE xoá (không gửi = giữ nguyên).
          prescription: f.prescription ?? (p.snap.rxDoctor !== undefined ? { doctorName: '' } : undefined),
        },
      })
      const next: Pending = { id: p.id, code: p.code, snap: snapOf(f, branch) }
      setPending(next)
      return stopIfPriceChanged(updated.total, f) ? null : next
    } catch (error) {
      if (getApiError(error)?.code === 'INVALID_DOCUMENT_STATE') {
        if ((await resolveClosed(p)) !== 'closed') return null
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
        // Adapter đổi doctorName → prescriberName, bỏ trường trống (mọi trường tuỳ chọn).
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

  /** Hiện mã QR cho đơn PENDING, theo tổng tiền đọc từ BE. Trả true khi hộp QR đã mở (hoặc đơn đã thu xong). */
  const openTransfer = async (p: Pending, f: BeCheckoutFields): Promise<boolean> => {
    const account = transfer.selected
    if (!account) {
      setFailure({ message: 'Chưa có tài khoản nhận tiền - cấu hình ở Cài đặt > Thanh toán' })
      return false
    }
    try {
      const state = await checkTransferOrder(p.id, cart.customerId)
      if (state.status === 'COMPLETED') {
        finishSale(p, state.order, `Đơn ${p.code} đã được thu`, true)
        return true
      }
      if (state.status === 'CLOSED') {
        dropExpired(p)
        return false
      }
      // Đơn 0đ: không có gì để chuyển, thu luôn.
      if (state.total <= 0) return await pay(p, f, 'transfer')
      setPending({ ...p, transfer: { total: state.total, account } })
      setQrOpen(true)
      return true
    } catch (error) {
      setFailure({ message: getApiError(error)?.message ?? 'Không đọc được đơn để tạo mã QR, thử lại' })
      return false
    }
  }

  /** Tạo đơn PENDING (dùng lại / thay dòng đơn cũ) rồi thu tiền (chuyển khoản: mở mã QR). */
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
      if (cart.paymentMethod === 'transfer') return await openTransfer(current, f)
      return await pay(current, f, cart.paymentMethod)
    } finally {
      setBusy(false)
    }
  }

  /** Thử thu lại đơn PENDING hiện có (sửa mã GD khi 1601). Không có pending / giỏ đã đổi → như confirm (R7). */
  const retryPay = async (f: BeCheckoutFields): Promise<boolean> => {
    if (!pending || !matches(pending, f) || cart.paymentMethod === 'transfer') return confirm(f)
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
      const outcome = await resolveClosed(pending)
      if (outcome === 'paid') return
      if (outcome === 'unknown') {
        toast.error(`Chưa đọc được trạng thái đơn ${pending.code}, thử lại`)
        throw error
      }
      toast.info('Đơn đã hết hạn hoặc đã bị huỷ trước đó')
    }
    setPending(null)
    setFailure(null)
  }

  /** Nút "Đã nhận chuyển khoản thành công": thu tay đơn đang chờ. */
  const confirmTransfer = async (transactionCode: string): Promise<boolean> => {
    if (!pending || busy) return false
    setFailure(null)
    setBusy(true)
    try {
      return await pay(pending, { transactionCode, discount: 0 }, 'transfer', MANUAL_TRANSFER_NOTE)
    } finally {
      setBusy(false)
    }
  }

  useTransferWatch(pending, busy, (order, state) => {
    // Người bán vừa đổi tab: đơn này được hỏi lại khi quay về tab của nó.
    if (useCartStore.getState().bePending?.id !== order.id) return
    if (state.status === 'COMPLETED') {
      finishSale(order, state.order, `Đã nhận chuyển khoản - bán xong hoá đơn ${order.code}`, true)
    } else dropExpired(order)
  })

  return {
    pending: pending ? { id: pending.id, code: pending.code } : undefined,
    /** Có khi hộp QR đang mở. */
    qr: qrOpen && pending?.transfer ? { code: pending.code, ...pending.transfer } : undefined,
    confirmTransfer,
    closeQr: () => {
      setQrOpen(false)
      setFailure(null)
    },
    failure: failure ?? undefined,
    busy,
    confirm,
    retryPay,
    cancelPending,
    /** Đóng hộp: xoá alert lỗi cũ, giữ nguyên pending. */
    resetFailure: () => setFailure(null),
  }
}
