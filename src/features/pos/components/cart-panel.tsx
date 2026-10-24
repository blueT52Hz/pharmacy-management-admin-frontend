import { useEffect, useState } from 'react'
import { ShoppingBag } from 'lucide-react'
import type { SalesOrderDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { formatMoney } from '@/lib/format-display'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { beCartBlockers } from '../lib/be-cart-blockers'
import { computeCartSubtotal, lineBlockedByBook } from '../lib/cart-subtotal'
import { useCartAllocation } from '../lib/use-cart-allocation'
import { useCartCompliance } from '../lib/use-cart-compliance'
import { useInteractionGate } from '../lib/use-interaction-gate'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'
import { CartLineRow } from './cart-line-row'
import { CartSummaryFields } from './cart-summary-fields'
import { CheckoutDialog } from './checkout-dialog'
import { InteractionOverrideDialog } from './interaction-override-dialog'
import { InteractionPanel } from './interaction-panel'
import { PatientContextPopover } from './patient-context-popover'
import { PriceBookSelect } from './price-book-select'

type Props = { onCompleted: (order: SalesOrderDetail) => void }

export function CartPanel({ onCompleted }: Props) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canSell = useCan('order:create')
  const canPay = useCan('order:pay')
  const beMode = isRealDomain('sales-order')
  const lines = useCartStore((s) => s.lines)
  const discount = useCartStore((s) => s.discount)
  const clearCart = useCartStore((s) => s.clear)
  const patient = usePatientContextStore((s) => s.patient)
  const setPatient = usePatientContextStore((s) => s.setPatient)
  const resetPatient = usePatientContextStore((s) => s.reset)
  const { drugById, units } = useDrugCatalog()
  const book = useSelectedPriceBook()
  const compliance = useCartCompliance()
  const allocation = useCartAllocation(branchId, canSell)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [overrideOpen, setOverrideOpen] = useState(false)
  const gate = useInteractionGate(lines.map((l) => l.drugId))
  const { check, override, resetLocal } = gate

  // Bối cảnh bệnh nhân là dữ liệu sức khoẻ: không được sống sót qua ca bán.
  // Xoá giỏ phải xoá luôn nó (hai store độc lập nên POS gọi cả hai).
  const clear = () => {
    clearCart()
    resetPatient()
    resetLocal()
  }
  // Giỏ về trống bằng cách xoá từng dòng cũng là hết ca bán.
  useEffect(() => {
    if (lines.length === 0) resetPatient()
  }, [lines.length, resetPatient])

  const subtotal = computeCartSubtotal(lines, drugById, book)
  const total = subtotal - discount

  // Mỗi lý do chặn là một câu để người bán biết VÌ SAO nút Hoàn tất mờ.
  const blockers: string[] = []
  if (lines.length === 0) blockers.push('Giỏ hàng trống')
  else {
    // BE: thêm R12/R14/quyền thu; xem trước FEFO là `POST /order/preview-allocation` (BE vẫn kiểm lại khi lập đơn).
    if (beMode) blockers.push(...beCartBlockers({ lines, customer: compliance.customer, canPay }))
    if (allocation.error) blockers.push(allocation.error)
    else if (!allocation.isReady) blockers.push('Đang kiểm tra tồn kho...')
    else if (allocation.previews?.some((p) => p.shortfall > 0)) {
      blockers.push('Có thuốc không đủ tồn — giảm số lượng hoặc xoá dòng đó')
    }
  }
  if (discount > subtotal) blockers.push('Giảm giá lớn hơn tạm tính')
  if (book && lines.some((l) => lineBlockedByBook(drugById.get(l.drugId), l, book))) {
    blockers.push(`Có hàng không có trong bảng giá "${book.name}" — xoá dòng đó hoặc đổi bảng giá`)
  }
  // Thuốc kiểm soát (BE vòng 2 có cờ `isControlled`; BE cũng chặn đơn không SĐT khách).
  if (compliance.controlledDrugs.length > 0) {
    if (!compliance.customer) {
      blockers.push('Thuốc kiểm soát: bắt buộc chọn khách hàng')
    } else if (!compliance.customerHasPhone) {
      blockers.push('Thuốc kiểm soát: khách hàng phải có số điện thoại')
    }
  }
  if (lines.length > 0 && gate.blocker) blockers.push(gate.blocker)
  const blocked = blockers.length > 0

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='flex items-center gap-2 font-semibold'>
          <ShoppingBag className='size-4' /> Giỏ hàng ({lines.length})
        </h3>
        <div className='flex flex-wrap items-center gap-2'>
          <PriceBookSelect disabled={!canSell} />
          {lines.length > 0 && (
            <>
              <PatientContextPopover
                patient={patient}
                onChange={setPatient}
                onReset={resetPatient}
              />
              <Button variant='ghost' size='sm' onClick={clear}>
                Xoá giỏ
              </Button>
            </>
          )}
        </div>
      </div>

      {lines.length === 0 ? (
        <div className='text-muted-foreground rounded-md border border-dashed p-8 text-center text-sm'>
          Chưa có thuốc nào. Tìm thuốc ở bên trái rồi bấm vào kết quả để thêm.
        </div>
      ) : (
        <div className='space-y-2'>
          {lines.map((line, i) => (
            <CartLineRow
              key={`${line.drugId}-${line.unitId}-${i}`}
              index={i}
              line={line}
              drug={drugById.get(line.drugId)}
              units={units}
              // preview theo đúng thứ tự dòng đã gửi lên.
              preview={allocation.previews?.[i]}
              showHint={!allocation.error}
              disabled={!canSell}
              book={book}
            />
          ))}
        </div>
      )}

      <InteractionPanel
        check={check}
        canSell={canSell}
        override={override}
        onOpenOverride={() => setOverrideOpen(true)}
        manualConfirmed={gate.manualConfirmed}
        onManualConfirmedChange={gate.setManualConfirmed}
      />

      <Separator />
      <CartSummaryFields disabled={!canSell} />
      <Separator />

      <dl className='space-y-1 text-sm'>
        <div className='flex justify-between'>
          <dt className='text-muted-foreground'>Tạm tính</dt>
          <dd>{formatMoney(subtotal)}</dd>
        </div>
        <div className='flex justify-between'>
          <dt className='text-muted-foreground'>Giảm giá</dt>
          <dd>- {formatMoney(discount)}</dd>
        </div>
        <div className='flex justify-between text-lg font-bold'>
          <dt>Tổng cộng</dt>
          <dd>{formatMoney(Math.max(0, total))}</dd>
        </div>
      </dl>

      {canSell ? (
        <>
          <Button
            size='lg'
            className='w-full'
            disabled={blocked}
            onClick={() => setCheckoutOpen(true)}
          >
            Hoàn tất
          </Button>
          {lines.length > 0 && blocked && (
            <ul className='text-destructive space-y-0.5 text-xs'>
              {blockers.map((b) => (
                <li key={b}>• {b}</li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className='text-muted-foreground text-center text-sm'>
          Tài khoản của bạn không có quyền bán hàng.
        </p>
      )}

      {/* Luôn mount (không unmount khi đóng) để dialog nhớ hoá đơn nháp đã tạo,
          mở lại không tạo thêm nháp thứ hai cho cùng một giỏ. */}
      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        interactionOverride={override}
        onCompleted={(order) => {
          resetLocal()
          onCompleted(order)
        }}
      />

      {canSell && (
        <InteractionOverrideDialog
          key={gate.saleNo}
          open={overrideOpen}
          onOpenChange={setOverrideOpen}
          majors={check.majors}
          onConfirm={gate.setOverride}
        />
      )}

    </div>
  )
}
