import { useState } from 'react'
import { toast } from 'sonner'
import { ChevronDown, ChevronRight, HeartPulse, Plus, Trash2 } from 'lucide-react'
import { MAX_ORDER_HEALTH_RECORDS, type OrderHealthDraft } from '@/api/contract'
import { useForWhomLabels, useHealthRecords } from '@/api/hooks/use-health-records'
import { useCan } from '@/hooks/use-can'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { HealthConsentField } from '@/features/customers/components/health-consent-field'
import { HealthRecordFields } from '@/features/customers/components/health-record-fields'
import { needsHealthConsent } from '@/features/customers/components/health-record-utils'
import { useCartStore } from '@/stores/cart-store'
import { POS_THEME } from '../lib/pos-theme'
import { healthDraftsSupported, usePosHealthContext } from '../lib/use-pos-health-context'

const EMPTY_DRAFT: OrderHealthDraft = { forWhom: '', content: '' }

/**
 * Khối "Khai bệnh sử" ngay trong đơn (cần `health-record:create`): tối đa 10 bản `{Mua cho, Nội dung}` gửi cùng đơn.
 * Khách lẻ vẫn khai được (bản được gắn vào khách khi sau này gắn SĐT cho đơn). Ô đồng ý hiện khi khách chưa đồng ý
 * hoặc là khách lẻ, và bắt buộc tích khi có bản khai. Giỏ lưu ở cart-store, xoá sau khi đơn được lập.
 *
 * Được GHIM ở đáy cột giỏ hàng (trên ô ghi chú), không nằm trong danh sách hàng cuộn được: giỏ dài cũng không làm
 * khối bị đẩy ra khỏi màn. Thu gọn được; tiêu đề luôn báo còn thiếu gì để người bán không phải mở ra mới biết.
 *
 * Điện thoại: chỉ ghim một thanh gọn (tên + chip trạng thái); bấm vào mở phần nhập trong ngăn kéo từ đáy màn hình,
 * để form không chiếm chỗ của giỏ hàng.
 */
export function PosHealthDrafts({ disabled }: { disabled?: boolean }) {
  const canCreate = useCan('health-record:create')
  const isMobile = useIsMobile()
  const drafts = useCartStore((s) => s.healthDrafts)
  const consent = useCartStore((s) => s.healthConsent) ?? false
  const patch = useCartStore((s) => s.patch)
  const { customerId, lookupPhone } = usePosHealthContext()
  const { data: labels } = useForWhomLabels(customerId, lookupPhone)
  const { data: records } = useHealthRecords(customerId, lookupPhone)
  // Máy tính: mở/thu gọn khối ngay trong cột. Điện thoại: mở/đóng ngăn kéo (mặc định đóng).
  const [open, setOpen] = useState(true)
  const [sheetOpen, setSheetOpen] = useState(false)
  // Vị trí bản đang chờ xác nhận bỏ (null = không có hộp thoại).
  const [removeIdx, setRemoveIdx] = useState<number | null>(null)

  if (!canCreate || !healthDraftsSupported()) return null
  const list = drafts ?? []
  const setList = (next: OrderHealthDraft[]) => patch({ healthDrafts: next.length > 0 ? next : undefined })
  // Bản trống hẳn coi như chưa khai: không đòi đồng ý, không báo thiếu, và tự bỏ khi đóng ngăn kéo.
  const isBlank = (d: OrderHealthDraft) => !d.forWhom.trim() && !d.content.trim()
  const filled = list.some((d) => !isBlank(d))
  const askConsent = filled && needsHealthConsent(records)

  if (list.length === 0) {
    return (
      <Button type='button' variant='outline' disabled={disabled}
        onClick={() => { setOpen(true); setSheetOpen(true); setList([EMPTY_DRAFT]) }}
        className='text-muted-foreground h-auto w-full shrink-0 justify-start border-dashed py-2 font-normal'>
        <HeartPulse className='text-primary size-4' />
        <span className='text-foreground font-medium'>Khai bệnh sử</span>
        <span className='truncate text-xs max-md:hidden'>dị ứng, bệnh nền, thuốc đang dùng, mua cho ai</span>
      </Button>
    )
  }

  const incomplete = list.some((d) => !isBlank(d) && (!d.forWhom.trim() || !d.content.trim()))
  // Một chip trạng thái duy nhất, ưu tiên cái chặn thanh toán.
  const status = incomplete ? 'Thiếu thông tin' : askConsent && !consent ? 'Chưa đồng ý' : null
  const canAdd = list.length < MAX_ORDER_HEALTH_RECORDS
  const addDraft = () => setList([...list, EMPTY_DRAFT])
  // Bản trống thì bỏ ngay, không hỏi; bản đã nhập mới hiện hộp xác nhận. Hết bản thì đóng luôn ngăn kéo.
  const dropDraft = (i: number) => {
    const next = list.filter((_, j) => j !== i)
    setList(next)
    if (next.length === 0) setSheetOpen(false)
  }
  const requestRemove = (i: number) => (isBlank(list[i]) ? dropDraft(i) : setRemoveIdx(i))

  // Ngăn kéo điện thoại: mỗi bản là một khối phẳng (tiêu đề "Bản n" + nút xoá, rồi hai ô full chiều ngang), không viền
  // đứt nét lồng trong ngăn kéo, ô đồng ý là một hàng nhẹ thay vì khung đỏ.
  const sheetBody = (
    <div className='space-y-4'>
      {list.map((d, i) => (
        <section key={i} className='space-y-2'>
          <div className='flex items-center justify-between'>
            <h3 className='text-muted-foreground text-xs font-semibold tracking-wide'>
              {list.length > 1 ? `Bản ${i + 1}` : 'Thông tin khai'}
            </h3>
            <Button type='button' variant='ghost' size='sm' className='text-muted-foreground h-7 px-2 text-xs'
              disabled={disabled} aria-label='Bỏ bản này' onClick={() => requestRemove(i)}>
              <Trash2 className='size-3.5' /> Bỏ
            </Button>
          </div>
          <HealthRecordFields compact value={d} labels={labels} records={records} disabled={disabled}
            onChange={(v) => setList(list.map((x, j) => (j === i ? v : x)))} />
        </section>
      ))}
      {askConsent && (
        <div className='border-t pt-3'>
          <HealthConsentField checked={consent} disabled={disabled} onChange={(v) => patch({ healthConsent: v })} />
        </div>
      )}
    </div>
  )

  const confirmRemove = (
    <ConfirmDialog
      open={removeIdx !== null}
      onOpenChange={(o) => !o && setRemoveIdx(null)}
      title={list.length > 1 && removeIdx !== null ? `Bỏ bản ${removeIdx + 1}?` : 'Bỏ bản khai này?'}
      desc='Nội dung đã nhập trong bản này sẽ bị xoá khỏi hoá đơn.'
      confirmText='Bỏ bản'
      destructive
      inlineActions
      handleConfirm={() => {
        if (removeIdx !== null) dropDraft(removeIdx)
        setRemoveIdx(null)
      }}
    />
  )

  // Ngăn kéo điện thoại: đã nhập mà chưa tích đồng ý thì không cho đóng (nhắc bằng toast thay vì dòng cảnh báo đỏ).
  // Chỉ có bản trống thì đóng tự do; các bản trống tự được bỏ khi đóng.
  const closeSheet = (next: boolean) => {
    if (!next) {
      if (askConsent && !consent) {
        toast.error('Cần tích đồng ý lưu thông tin sức khỏe')
        return
      }
      const kept = list.filter((d) => !isBlank(d))
      if (kept.length !== list.length) setList(kept)
    }
    setSheetOpen(next)
  }

  const body = (
    <>
      {list.map((d, i) => (
        <div key={i} className='flex items-start gap-2 rounded-md border border-dashed p-2'>
          {/* Nhiều bản thì đánh số để phân biệt, khỏi nhầm khi bỏ một bản. */}
          {list.length > 1 && (
            <span className='bg-primary/10 text-primary mt-5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold'>
              {i + 1}
            </span>
          )}
          <div className='min-w-0 flex-1'>
            <HealthRecordFields compact value={d} labels={labels} records={records} disabled={disabled}
              onChange={(v) => setList(list.map((x, j) => (j === i ? v : x)))} />
          </div>
          <Button type='button' variant='ghost' size='icon' className='text-muted-foreground mt-5 size-8 shrink-0'
            disabled={disabled} title='Bỏ bản này' aria-label='Bỏ bản này'
            onClick={() => requestRemove(i)}>
            <Trash2 className='size-4' />
          </Button>
        </div>
      ))}
      {askConsent && (
        // Một hàng: ô tích bên trái, lời nhắc đỏ bên phải (chưa tích thì cả hàng ngả đỏ nhẹ).
        <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-2 py-1.5',
          consent ? 'bg-muted/50' : 'bg-destructive/5 ring-destructive/30 ring-1')}>
          <HealthConsentField checked={consent} disabled={disabled} onChange={(v) => patch({ healthConsent: v })} />
          {!consent && <p className='text-destructive ms-auto text-xs font-medium'>Cần tích đồng ý trước khi thanh toán</p>}
        </div>
      )}
    </>
  )

  const chip = status && (
    <span className='bg-destructive/10 text-destructive shrink-0 rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap'>{status}</span>
  )

  if (isMobile) {
    return (
      <>
        <button type='button' onClick={() => setSheetOpen(true)}
          className='bg-card border-s-primary/70 flex h-11 shrink-0 items-center gap-2 rounded-lg border border-s-[3px] px-3 text-sm font-semibold shadow-sm active:scale-[0.99]'>
          <HeartPulse className='text-primary size-4 shrink-0' />
          <span className='truncate'>Khai bệnh sử</span>
          <span className='text-muted-foreground shrink-0 text-xs font-normal'>{list.length} bản</span>
          <span className='ms-auto flex items-center gap-1'>
            {chip}
            <ChevronRight className='text-muted-foreground size-4 shrink-0' />
          </span>
        </button>
        <Sheet open={sheetOpen} onOpenChange={closeSheet}>
          {/* Không tự focus ô đầu: tránh bật bàn phím và danh sách gợi ý ngay khi vừa mở ngăn kéo. */}
          <SheetContent side='bottom' className='max-h-[88svh] gap-0 rounded-t-xl' style={POS_THEME}
            onOpenAutoFocus={(e) => e.preventDefault()}>
            <div className='flex items-center gap-2 border-b px-4 py-3 pe-12'>
              <HeartPulse className='text-primary size-4 shrink-0' />
              <SheetTitle className='text-base'>Khai bệnh sử</SheetTitle>
              {chip}
            </div>
            <SheetDescription className='sr-only'>Khai bệnh sử đi kèm hoá đơn đang mở</SheetDescription>
            <div className='min-h-0 flex-1 overflow-y-auto p-4'>{sheetBody}</div>
            <div className='flex gap-2 border-t p-3'>
              {canAdd && (
                <Button type='button' variant='outline' className='h-11 flex-1' disabled={disabled} onClick={addDraft}>
                  <Plus className='size-4' /> Thêm bản
                </Button>
              )}
              <Button type='button' className='h-11 flex-1' onClick={() => closeSheet(false)}>Xong</Button>
            </div>
          </SheetContent>
        </Sheet>
        {confirmRemove}
      </>
    )
  }

  return (
    <div className='bg-card border-s-primary/70 shrink-0 rounded-lg border border-s-[3px] shadow-sm'>
      <div className='flex items-center gap-2 px-3 py-2 text-sm font-semibold'>
        <button type='button' className='flex min-w-0 items-center gap-2 text-start' aria-expanded={open}
          onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronDown className='size-4 shrink-0' /> : <ChevronRight className='size-4 shrink-0' />}
          <HeartPulse className='text-primary size-4 shrink-0' />
          <span className='truncate'>Khai bệnh sử trong đơn</span>
          <span className='text-muted-foreground shrink-0 text-xs font-normal'>({list.length}/{MAX_ORDER_HEALTH_RECORDS})</span>
        </button>
        {chip}
        {open && canAdd && (
          <Button type='button' variant='ghost' size='sm' className='ms-auto h-7 shrink-0 px-2 text-xs' disabled={disabled}
            onClick={addDraft}>
            <Plus className='size-3.5' /> Thêm bản
          </Button>
        )}
      </div>

      {open && <div className='max-h-[40vh] space-y-2 overflow-y-auto border-t p-3'>{body}</div>}
      {confirmRemove}
    </div>
  )
}
