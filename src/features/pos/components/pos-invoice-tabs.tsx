import { useState } from 'react'
import { ArrowLeftRight, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useInvoiceTabs } from '../lib/use-invoice-tabs'

/** Tab "Hóa đơn 1, 2…" trên thanh xanh: phục vụ nhiều khách cùng lúc như KiotViet. */
export function PosInvoiceTabs() {
  const { tabs, activeTabId, newTab, switchTab, closeTab } = useInvoiceTabs()
  const activeLines = useCartStore((s) => s.lines.length)
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const requestClose = (id: number) => {
    const lineCount = id === activeTabId ? activeLines : tabs.find((t) => t.id === id)?.data.lines.length
    // Tab còn hàng thì hỏi trước (modal của app, không dùng hộp trình duyệt).
    if (lineCount) setConfirmId(id)
    else closeTab(id)
  }
  const confirmNo = tabs.find((t) => t.id === confirmId)?.no

  return (
    <div className='flex min-w-0 items-end gap-1 self-stretch overflow-x-auto'>
      {tabs.map((t) => {
        const active = t.id === activeTabId
        return (
          <div
            key={t.id}
            className={cn(
              'flex h-[49px] min-w-44 shrink-0 items-center justify-between gap-3 rounded-t-lg px-4 text-sm font-bold max-md:h-9 max-md:min-w-28 max-md:px-2',
              active ? 'bg-background text-foreground' : 'hover:bg-primary-foreground/15'
            )}
          >
            <button type='button' className='flex items-center gap-3' onClick={() => switchTab(t.id)}>
              {active && <ArrowLeftRight className='text-primary size-5' />}
              Hóa đơn {t.no}
            </button>
            <button
              type='button'
              aria-label={`Đóng Hóa đơn ${t.no}`}
              className='opacity-70 hover:opacity-100'
              onClick={() => requestClose(t.id)}
            >
              <X className='size-4' />
            </button>
          </div>
        )
      })}
      <button
        type='button'
        aria-label='Thêm hoá đơn mới'
        title='Thêm hoá đơn mới'
        className='hover:bg-primary-foreground/15 mb-[13px] ms-3 grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-current'
        onClick={newTab}
      >
        <Plus className='size-4' strokeWidth={2.5} />
      </button>

      <ConfirmDialog
        open={confirmId !== null}
        onOpenChange={(o) => !o && setConfirmId(null)}
        title={`Đóng Hóa đơn ${confirmNo ?? ''}?`}
        desc='Hoá đơn này còn hàng chưa thanh toán. Đóng tab sẽ bỏ toàn bộ thông tin đã nhập.'
        confirmText='Đồng ý'
        destructive
        handleConfirm={() => {
          if (confirmId !== null) closeTab(confirmId)
          setConfirmId(null)
        }}
      />
    </div>
  )
}
