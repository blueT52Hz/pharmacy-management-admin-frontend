import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  PAYMENT_METHOD_LABELS,
  type InteractionOverrideInput,
  type SalesOrderDetail,
} from '@/api/contract'
import {
  useCompleteSalesOrder,
  useCreateSalesOrder,
} from '@/api/hooks/use-sales-orders'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { computeCartSubtotal } from '../lib/cart-subtotal'
import { useCartCompliance } from '../lib/use-cart-compliance'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'
import { PrescriptionWarning } from './prescription-warning'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompleted: (order: SalesOrderDetail) => void
  /** Ghi đè cảnh báo major đã được xác thực mật khẩu — gắn vào hoá đơn. */
  interactionOverride?: InteractionOverrideInput
}

/** Hoá đơn nháp đã tạo ở bước 1, kèm giỏ lúc tạo để biết còn khớp giỏ hiện tại không. */
type Draft = {
  id: string
  code: string
  cart: Pick<
    ReturnType<typeof useCartStore.getState>,
    'lines' | 'customerId' | 'discount' | 'paymentMethod' | 'note' | 'priceBookId'
  > & { interactionOverride?: InteractionOverrideInput }
}

type Failure = { message: string; draftCode?: string; code?: string }

export function CheckoutDialog({
  open,
  onOpenChange,
  onCompleted,
  interactionOverride,
}: Props) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const cart = useCartStore()
  const { drugById } = useDrugCatalog()
  const book = useSelectedPriceBook()
  const queryClient = useQueryClient()
  const compliance = useCartCompliance()
  const createOrder = useCreateSalesOrder()
  const completeOrder = useCompleteSalesOrder()

  const [rxConfirmed, setRxConfirmed] = useState(false)
  const [controlledConfirmed, setControlledConfirmed] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)

  const subtotal = computeCartSubtotal(cart.lines, drugById, book)
  const rxOnly = compliance.rxDrugs.filter((d) => !d.isControlled)
  const hasControlled = compliance.controlledDrugs.length > 0

  const confirmationsOk =
    (rxOnly.length === 0 || rxConfirmed) &&
    (!hasControlled ||
      (controlledConfirmed && !!compliance.customer && compliance.customerHasPhone))

  const close = (next: boolean) => {
    // Đang gửi thì không cho đóng: bước 2 chưa xong mà đóng là mất dấu kết quả.
    if (busy) return
    if (!next) {
      setFailure(null)
      setRxConfirmed(false)
      setControlledConfirmed(false)
    }
    onOpenChange(next)
  }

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

  const handleConfirm = async () => {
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
        setRxConfirmed(false)
        setControlledConfirmed(false)
        cart.clear()
        // Bối cảnh bệnh nhân (dữ liệu sức khoẻ) bị xoá CÙNG LÚC với giỏ.
        usePatientContextStore.getState().reset()
        onOpenChange(false)
        onCompleted(done)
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

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Xác nhận bán hàng</DialogTitle>
          <DialogDescription>
            Kiểm tra lại trước khi trừ kho. Hoá đơn đã hoàn tất chỉ huỷ được, không sửa.
          </DialogDescription>
        </DialogHeader>

        <dl className='space-y-1 text-sm'>
          <Row label='Số mặt hàng' value={String(cart.lines.length)} />
          <Row
            label='Khách hàng'
            value={compliance.customer?.name ?? 'Khách lẻ'}
          />
          <Row label='Thanh toán' value={PAYMENT_METHOD_LABELS[cart.paymentMethod]} />
          <Row label='Giảm giá' value={formatMoney(cart.discount)} />
          <div className='flex justify-between border-t pt-2 text-base font-bold'>
            <dt>Tổng tiền</dt>
            <dd>{formatMoney(Math.max(0, subtotal - cart.discount))}</dd>
          </div>
        </dl>

        <PrescriptionWarning
          rxDrugs={compliance.rxDrugs}
          controlledDrugs={compliance.controlledDrugs}
          customer={compliance.customer}
          rxConfirmed={rxConfirmed}
          onRxConfirmedChange={setRxConfirmed}
          controlledConfirmed={controlledConfirmed}
          onControlledConfirmedChange={setControlledConfirmed}
          disabled={busy}
        />

        {failure && (
          <Alert variant='destructive'>
            <AlertTitle>
              {failure.code === 'INSUFFICIENT_STOCK'
                ? 'Không đủ tồn kho'
                : 'Chưa bán được'}
            </AlertTitle>
            <AlertDescription className='space-y-1'>
              <p>{failure.message}</p>
              {failure.code === 'INSUFFICIENT_STOCK' && (
                <p>Đóng hộp thoại này, giảm số lượng trong giỏ rồi bán lại.</p>
              )}
              {failure.draftCode ? (
                <p>
                  Hoá đơn <strong>{failure.draftCode}</strong> đã được lưu ở
                  trạng thái nháp. Bạn không cần nhập lại: bấm &quot;Xác nhận
                  bán&quot; để thử lại, hoặc vào mục Hoá đơn để hoàn tất sau.
                </p>
              ) : (
                <p>Chưa có hoá đơn nào được tạo, giỏ hàng vẫn còn nguyên.</p>
              )}
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant='outline' disabled={busy} onClick={() => close(false)}>
            Quay lại giỏ
          </Button>
          <Button disabled={busy || !confirmationsOk} onClick={handleConfirm}>
            {busy ? 'Đang xử lý...' : 'Xác nhận bán'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex justify-between'>
      <dt className='text-muted-foreground'>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
