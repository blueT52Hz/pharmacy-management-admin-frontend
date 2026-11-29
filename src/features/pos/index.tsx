import { useEffect, useState } from 'react'
import { Bot, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import type { SalesOrderDetail } from '@/api/contract'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AssistantSheet } from '@/features/drug-assistant'
import { CartPanel } from './components/cart-panel'
import { CheckoutDialog } from './components/checkout-dialog'
import { DrugSearchPanel } from './components/drug-search-panel'
import { InteractionOverrideDialog } from './components/interaction-override-dialog'
import { PharmacistApprovalDialog } from './components/pharmacist-approval-dialog'
import { PosBranchMenu } from './components/pos-branch-menu'
import { PosInvoiceTabs } from './components/pos-invoice-tabs'
import { PosModeBar } from './components/pos-mode-bar'
import { PosNormalSalePanel } from './components/pos-normal-sale-panel'
import { PosPendingOrders } from './components/pos-pending-orders'
import { PosPaymentPanel } from './components/pos-payment-panel'
import { POS_PRODUCT_SEARCH_ID, PosProductSearchBox } from './components/pos-product-search-box'
import { ReceiptPrint } from './components/receipt-print'
import { useCheckout } from './lib/use-checkout'
import { useControlledDrugAlert } from './lib/use-controlled-drug-alert'
import { cn } from '@/lib/utils'
import { POS_CUSTOMER_SEARCH_ID } from './components/customer-combobox'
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
  const [overrideOpen, setOverrideOpen] = useState(false)
  const [nluOpen, setNluOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  // F15: màn hẹp (< md) không đủ chỗ cho hai cột → xem từng phần bằng tab. Bán thường mặc định mở lưới hàng.
  const [mobilePane, setMobilePane] = useState<'cart' | 'panel'>(mode === 'quick' ? 'cart' : 'panel')

  const checkout = useCheckout({
    interactionOverride: sale.gate.override,
    onCompleted: (order) => {
      sale.gate.resetLocal()
      setPayOpen(false)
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
    if (sale.blockers.length > 0) {
      toast.error(sale.blockers[0])
      return
    }
    // Thuốc kê đơn/kiểm soát: dược sĩ xác nhận trước; còn lại trả tiền luôn như KiotViet.
    if (sale.needsConfirm) setConfirmOpen(true)
    else void checkout.pay({ paidAmount: sale.paid, discount: sale.discount })
  }

  usePosHotkeys({
    onSearch: () => document.getElementById(POS_PRODUCT_SEARCH_ID)?.focus(),
    onCustomer: () => document.getElementById(POS_CUSTOMER_SEARCH_ID)?.focus(),
    onCustomerPaid: () => {
      if (mode === 'normal') setPayOpen(true)
      // Ngăn kéo cần một nhịp để mount ô nhập.
      setTimeout(() => document.getElementById('pos-customer-paid')?.focus(), 50)
    },
    onPay: () => {
      if (mode === 'normal' && !payOpen) setPayOpen(true)
      else pay()
    },
  })

  return (
    // Màu xanh KiotViet chỉ áp cho màn bán (biến CSS cục bộ), không đổi theme các trang quản trị.
    <div className='bg-muted/50 flex h-svh flex-col text-sm' style={{ ...POS_THEME, fontFamily: POS_FONT }}>
      <header className='bg-primary text-primary-foreground flex h-14 shrink-0 items-end gap-2 ps-[7px] pe-3 xl:gap-4 xl:pe-4 max-md:h-auto max-md:flex-wrap max-md:gap-x-2 max-md:gap-y-1 max-md:px-2 max-md:pt-2'>
        <div data-tour='pos-search' className='flex min-w-0 shrink items-center gap-2 self-center md:w-[clamp(17.5rem,36vw,30rem)] md:shrink-0 max-md:order-first max-md:w-full max-md:min-w-0'>
          <PosProductSearchBox disabled={!sale.canSell} />
          <div className='flex shrink-0 items-center'>
          <Button
            variant='ghost'
            size='icon'
            className='hover:bg-primary-foreground/15 hover:text-primary-foreground shrink-0'
            data-tour='pos-nlu-search'
            title='Tìm thuốc bằng câu hỏi'
            aria-label='Tìm thuốc bằng câu hỏi'
            onClick={() => setNluOpen(true)}
          >
            <Sparkles className='size-5' />
          </Button>
          <Button
            variant='ghost'
            size='icon'
            className='hover:bg-primary-foreground/15 hover:text-primary-foreground shrink-0'
            data-tour='pos-assistant'
            title='Trợ lý hỏi đáp thuốc'
            aria-label='Trợ lý hỏi đáp thuốc'
            onClick={() => setAssistantOpen(true)}
          >
            <Bot className='size-5' />
          </Button>
          </div>
        </div>
        <PosInvoiceTabs />
        <div className='ms-auto flex shrink-0 items-center gap-1 self-center'>
          <PosPendingOrders />
          <PosBranchMenu />
        </div>
      </header>

      {!sale.canSell && (
        <p className='bg-destructive/10 text-destructive px-4 py-2 text-sm'>
          Tài khoản của bạn không có quyền bán hàng — chỉ xem được tồn bán được.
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
          <CartPanel sale={sale} layout={mode} onOpenOverride={() => setOverrideOpen(true)} />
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
        </aside>
      </main>

      <PosModeBar mode={mode} onChange={setMode} />

      <CheckoutDialog open={confirmOpen} onOpenChange={setConfirmOpen} sale={sale} checkout={checkout} />
      {sale.canSell && sale.gate.realMode && (
        <PharmacistApprovalDialog
          key={sale.gate.saleNo}
          open={overrideOpen}
          onOpenChange={setOverrideOpen}
          drugIds={sale.lines.map((l) => l.drugId)}
          majors={sale.gate.check.majors}
          onConfirm={sale.gate.setOverride}
        />
      )}
      {sale.canSell && !sale.gate.realMode && (
        <InteractionOverrideDialog
          key={sale.gate.saleNo}
          open={overrideOpen}
          onOpenChange={setOverrideOpen}
          majors={sale.gate.check.majors}
          onConfirm={sale.gate.setOverride}
        />
      )}
      <Dialog open={nluOpen} onOpenChange={setNluOpen}>
        <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-xl'>
          <DialogHeader>
            <DialogTitle>Tìm thuốc</DialogTitle>
            <DialogDescription>Tìm theo tên hoặc gõ câu hỏi, bấm vào thuốc để chọn đơn vị và số lượng.</DialogDescription>
          </DialogHeader>
          <DrugSearchPanel />
        </DialogContent>
      </Dialog>
      <AssistantSheet open={assistantOpen} onOpenChange={setAssistantOpen} />
      <ReceiptPrint order={printed} open={printOpen} onOpenChange={setPrintOpen} />
    </div>
  )
}
