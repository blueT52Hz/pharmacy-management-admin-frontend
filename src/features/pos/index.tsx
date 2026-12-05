import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { InteractionWarning, SalesOrderDetail } from '@/api/contract'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { AssistantChatPanel } from '@/features/drug-assistant'
import { CartPanel } from './components/cart-panel'
import { CheckoutDialog } from './components/checkout-dialog'
import { InteractionOverrideDialog } from './components/interaction-override-dialog'
import { PharmacistApprovalDialog } from './components/pharmacist-approval-dialog'
import { PosAssistantDrugResults } from './components/pos-assistant-drug-results'
import { PosBranchMenu } from './components/pos-branch-menu'
import { PosInvoiceTabs } from './components/pos-invoice-tabs'
import { PosModeBar } from './components/pos-mode-bar'
import { PosNormalSalePanel } from './components/pos-normal-sale-panel'
import { PosPendingOrders } from './components/pos-pending-orders'
import { PosPaymentPanel } from './components/pos-payment-panel'
import { POS_PRODUCT_SEARCH_ID, PosProductSearchBox } from './components/pos-product-search-box'
import { PosSideTabs } from './components/pos-side-tabs'
import { PosTransferQrDialog } from './components/pos-transfer-qr-dialog'
import { PriceBookSelect } from './components/price-book-select'
import { ReceiptPrint } from './components/receipt-print'
import { useCheckout } from './lib/use-checkout'
import { useControlledDrugAlert } from './lib/use-controlled-drug-alert'
import { cn } from '@/lib/utils'
import { POS_CUSTOMER_SEARCH_ID, POS_PAYMENT_CUSTOMER_SEARCH_ID } from './components/customer-combobox'
import { POS_FONT, POS_THEME, usePosTheme } from './lib/pos-theme'
import { usePosHotkeys } from './lib/use-pos-hotkeys'
import { usePosSale } from './lib/use-pos-sale'
import { useSaleMode } from './lib/use-sale-mode'

/** Màn bán hàng toàn trang kiểu KiotViet: Bán nhanh / Bán thường, nhiều tab hoá đơn. */
export function Pos() {
  usePosTheme()
  const [mode, setMode] = useSaleMode()
  const sale = usePosSale()
  useControlledDrugAlert()
  const resetPatient = usePatientContextStore((s) => s.reset)
  // Hoá đơn vừa bán xong, mở ra để in. Giỏ đã được xoá nên cần giữ riêng ở đây.
  const [printed, setPrinted] = useState<SalesOrderDetail | null>(null)
  const [printOpen, setPrintOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  // `targets` rỗng = xác nhận kiểm tra thủ công. Giữ nội dung khi đóng để hộp không đổi chữ lúc đang ẩn.
  const [approval, setApproval] = useState<{ open: boolean; targets: InteractionWarning[]; atCheckout: boolean }>(
    { open: false, targets: [], atCheckout: false }
  )
  const requestApproval = (target: InteractionWarning[] | 'manual', atCheckout = false) =>
    setApproval({ open: true, targets: target === 'manual' ? [] : target, atCheckout })
  const setApprovalOpen = (open: boolean) => setApproval((a) => ({ ...a, open }))
  // Tab của cột phải: `main` là Hàng hóa (Bán thường) hoặc Thanh toán (Bán nhanh).
  const [sideTab, setSideTab] = useState<'main' | 'chat'>('main')
  // F15: màn hẹp (< md) không đủ chỗ cho hai cột → xem từng phần bằng tab. Bán thường mặc định mở lưới hàng.
  const [mobilePane, setMobilePane] = useState<'cart' | 'panel'>(mode === 'quick' ? 'cart' : 'panel')
  const openMainPanel = () => {
    setSideTab('main')
    setMobilePane('panel')
  }
  // Phần tử trong tab đang ẩn không nhận focus: chuyển về tab chính, chờ một nhịp cho hiện / mount xong.
  const focusInMainTab = (...ids: string[]) => {
    setSideTab('main')
    setTimeout(() => ids.map((id) => document.getElementById(id)).find(Boolean)?.focus(), 50)
  }

  const checkout = useCheckout({
    interactionOverride: sale.gate.override,
    onCompleted: (order) => {
      sale.gate.resetLocal()
      setPayOpen(false)
      setPrinted(order)
      setPrintOpen(true)
    },
    onPaidKeptCart: (order) => {
      setPrinted(order)
      setPrintOpen(true)
    },
    onInsufficientStock: sale.allocation.refresh,
  })

  // Giỏ về trống bằng cách xoá từng dòng cũng là hết ca bán: bỏ bối cảnh bệnh nhân.
  const lineCount = sale.lines.length
  useEffect(() => {
    if (lineCount === 0) resetPatient()
  }, [lineCount, resetPatient])

  const pay = () => {
    if (!sale.canSell || checkout.busy) return
    const { gate } = sale
    const other = sale.blockers.find((b) => b !== gate.blocker)
    if (other) {
      toast.error(other)
      return
    }
    // Chỉ còn vướng tương tác: mở thẳng hộp duyệt tất cả.
    if (gate.needsApproval) {
      requestApproval(gate.check.status === 'failed' ? 'manual' : gate.pending, true)
      return
    }
    if (sale.blockers.length > 0) {
      toast.error(sale.blockers[0])
      return
    }
    // Thuốc kê đơn/kiểm soát: dược sĩ xác nhận trước; còn lại trả tiền luôn như KiotViet.
    if (sale.needsConfirm) setConfirmOpen(true)
    else void checkout.pay({ paidAmount: sale.paid, discount: sale.discount })
  }

  usePosHotkeys({
    // Bán nhanh: ô tìm hàng ở thanh xanh, không phụ thuộc tab cột phải.
    onSearch: () => {
      if (mode === 'quick') document.getElementById(POS_PRODUCT_SEARCH_ID)?.focus()
      else focusInMainTab(POS_PRODUCT_SEARCH_ID)
    },
    onCustomer: () => {
      if (mode === 'quick') focusInMainTab(POS_CUSTOMER_SEARCH_ID)
      else
        (document.getElementById(POS_PAYMENT_CUSTOMER_SEARCH_ID) ?? document.getElementById(POS_CUSTOMER_SEARCH_ID))?.focus()
    },
    onCustomerPaid: () => {
      if (mode === 'normal') setPayOpen(true)
      else setSideTab('main')
      // Hộp thanh toán cần một nhịp để mount ô nhập.
      setTimeout(() => document.getElementById('pos-customer-paid')?.focus(), 50)
    },
    onPay: () => {
      if (mode === 'quick') setSideTab('main')
      if (mode === 'normal' && !payOpen) setPayOpen(true)
      else pay()
    },
  })

  return (
    // Màu xanh KiotViet chỉ áp cho màn bán (biến CSS cục bộ), không đổi theme các trang quản trị.
    <div className='bg-muted/50 flex h-svh flex-col text-sm' style={{ ...POS_THEME, fontFamily: POS_FONT }}>
      <header className='bg-primary text-primary-foreground flex h-14 shrink-0 items-end gap-2 ps-[7px] pe-3 xl:gap-4 xl:pe-4 max-md:h-auto max-md:flex-wrap max-md:gap-x-2 max-md:gap-y-1 max-md:px-2 max-md:pt-2'>
        {/* Bán nhanh: ô tìm hàng ở thanh xanh. Bán thường: ô này nằm đầu cột phải, trên lưới hàng. */}
        {mode === 'quick' && (
          <div data-tour='pos-search'
            className='flex min-w-0 shrink items-center self-center md:w-[clamp(17.5rem,36vw,30rem)] md:shrink-0 max-md:order-first max-md:w-full'>
            <PosProductSearchBox variant='bar' disabled={!sale.canSell} />
          </div>
        )}
        <PosInvoiceTabs />
        <div className='ms-auto flex shrink-0 items-center gap-1 self-center'>
          <PosPendingOrders />
          <PosBranchMenu />
        </div>
      </header>

      {!sale.canSell && (
        <p className='bg-destructive/10 text-destructive px-4 py-2 text-sm'>
          Tài khoản của bạn không có quyền bán hàng - chỉ xem được tồn bán được.
        </p>
      )}

      {/* F15: điện thoại — chọn xem Hoá đơn hoặc Hàng hoá / Thanh toán. */}
      <div role='tablist' className='bg-card grid shrink-0 grid-cols-2 border-b md:hidden'>
        {(
          [
            ['cart', `Hoá đơn (${sale.lines.length})`],
            ['panel', mode === 'quick' ? 'Thanh toán' : 'Hàng hoá & thanh toán'],
          ] as const
        ).map(([pane, label]) => (
          <button
            key={pane}
            type='button'
            role='tab'
            aria-selected={mobilePane === pane}
            onClick={() => setMobilePane(pane)}
            className={cn(
              'border-b-2 py-2.5 text-sm font-medium',
              mobilePane === pane ? 'border-primary text-primary' : 'text-muted-foreground border-transparent'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <main className='flex min-h-0 flex-1 gap-3 p-3 max-md:p-2'>
        <section data-tour='pos-cart' className={cn('min-w-0 flex-1', mobilePane !== 'cart' && 'max-md:hidden')}>
          <CartPanel sale={sale} layout={mode} onRequestApproval={requestApproval} onPickGoods={openMainPanel} />
        </section>
        {/* Bán nhanh: cột phải hẹp chỉ có khung thanh toán; Bán thường: rộng hơn cho lưới hàng. */}
        <aside
          className={cn(
            'bg-card flex shrink-0 flex-col rounded-lg p-5 shadow-sm',
            mode === 'quick' ? 'w-[27%] min-w-[24rem]' : 'w-[38%] min-w-[26rem]',
            // Điện thoại: chiếm cả chiều ngang, chỉ hiện khi chọn tab.
            'max-md:w-full max-md:min-w-0 max-md:p-3',
            mobilePane !== 'panel' && 'max-md:hidden'
          )}
        >
          <PosSideTabs
            tabs={[['main', mode === 'quick' ? 'Thanh toán' : 'Hàng hóa'], ['chat', 'Chatbot']]}
            value={sideTab}
            onChange={setSideTab}
            // Bảng giá quyết định giá trong giỏ nên thấy ở cả hai tab (điện thoại chọn trong hộp thanh toán).
            trailing={mode === 'normal' ? (
              <div className='max-md:hidden'>
                <PriceBookSelect disabled={!sale.canSell} />
              </div>
            ) : undefined}
          />
          {/* Luôn mount, chỉ ẩn: giữ trang lưới, chữ đang gõ và dữ liệu đang nhập ở khung thanh toán. */}
          <div className={cn('flex min-h-0 flex-1 flex-col', sideTab !== 'main' && 'hidden')}>
            {mode === 'quick' ? (
              <PosPaymentPanel sale={sale} checkout={checkout} onPay={pay} variant='panel' />
            ) : (
              <PosNormalSalePanel
                sale={sale}
                checkout={checkout}
                payOpen={payOpen}
                onPayOpenChange={setPayOpen}
                onPay={pay}
              />
            )}
          </div>
          {sideTab === 'chat' && (
            <AssistantChatPanel
              renderDrugResults={(filters, onChange, recommended) => (
                <PosAssistantDrugResults filters={filters} onFiltersChange={onChange} recommended={recommended} />
              )}
            />
          )}
        </aside>
      </main>

      {/* Điện thoại: tab Hoá đơn không có nút trả tiền, thêm lối tắt sang tab Thanh toán khi đã có hàng. */}
      {mobilePane === 'cart' && lineCount > 0 && (
        <div className='bg-card shrink-0 border-t px-2 py-2 md:hidden'>
          <button
            type='button'
            onClick={openMainPanel}
            className='bg-primary text-primary-foreground h-11 w-full rounded-lg text-sm font-semibold active:scale-[0.98]'
          >
            {mode === 'quick' ? 'Thanh toán' : 'Chọn thêm hàng / Thanh toán'}
          </button>
        </div>
      )}

      <PosModeBar mode={mode} onChange={setMode} />

      <CheckoutDialog open={confirmOpen} onOpenChange={setConfirmOpen} sale={sale} checkout={checkout} />
      <PosTransferQrDialog checkout={checkout} />
      {sale.canSell && sale.gate.realMode && (
        <PharmacistApprovalDialog
          key={sale.gate.saleNo}
          open={approval.open}
          onOpenChange={setApprovalOpen}
          lines={sale.lines}
          checkKey={sale.gate.check.key}
          targets={approval.targets}
          atCheckout={approval.atCheckout}
          onApproved={sale.gate.addApproval}
        />
      )}
      {sale.canSell && !sale.gate.realMode && (
        <InteractionOverrideDialog
          key={sale.gate.saleNo}
          open={approval.open}
          onOpenChange={setApprovalOpen}
          majors={sale.gate.check.majors}
          onConfirm={sale.gate.setOverride}
        />
      )}
      <ReceiptPrint order={printed} open={printOpen} onOpenChange={setPrintOpen} />
    </div>
  )
}
