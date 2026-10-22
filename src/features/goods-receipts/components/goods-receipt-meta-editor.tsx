import { useState } from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { useGoodsReceiptStaff, useUpdateGoodsReceiptMeta } from '@/api/hooks/use-goods-receipts'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'
import { receiptToLocalInput } from '../editor/goods-receipt-draft'

/** Chế độ BE: không có API sửa phiếu đã nhập → khoá cả 3 ô. */
function LockedMeta({ doc }: { doc: GoodsReceiptWithLines }) {
  return (
    <div className='grid gap-2 md:grid-cols-3'>
      <label className='grid gap-1 text-xs'><span className='text-muted-foreground'>Người nhập</span>
        <Input className='h-8' disabled value='' /></label>
      <label className='grid gap-1 text-xs'><span className='text-muted-foreground'>Ngày nhập</span>
        <Input className='h-8' disabled value={doc.receivedAt ? formatDocDateTime(doc.receivedAt) : ''} /></label>
      <label className='grid gap-1 text-xs'><span className='text-muted-foreground'>Ghi chú</span>
        <Input className='h-8' disabled value={doc.note ?? ''} /></label>
      <div className='md:col-span-3'><BeMissingNote /></div>
    </div>
  )
}

/** Phiếu ĐÃ NHẬP (KiotViet): sửa Người nhập, Ngày nhập, Ghi chú rồi "Lưu". Không đụng hàng/tiền. */
export function GoodsReceiptMetaEditor({ doc }: { doc: GoodsReceiptWithLines }) {
  return isRealDomain('goods-receipt') ? <LockedMeta doc={doc} /> : <MetaForm doc={doc} />
}

function MetaForm({ doc }: { doc: GoodsReceiptWithLines }) {
  const { data: staff = [] } = useGoodsReceiptStaff(doc.branchId)
  const update = useUpdateGoodsReceiptMeta()
  const init = { receiverId: doc.receiverId ?? doc.createdBy, receiptDate: receiptToLocalInput(doc.receiptDate), note: doc.note ?? '' }
  const [v, setV] = useState(init)
  const changed = JSON.stringify(v) !== JSON.stringify(init)
  // Người nhập cũ đã nghỉ vẫn hiện tên.
  const options = staff.map((u) => ({ value: u.id, label: u.fullName }))
  if (!options.some((o) => o.value === init.receiverId)) options.unshift({ value: init.receiverId, label: doc.receiverName || '—' })

  const save = async () => {
    try {
      await update.mutateAsync({ id: doc.id, input: { receiverId: v.receiverId, receiptDate: new Date(v.receiptDate).toISOString(), note: v.note.trim() || undefined } })
      toast.success(`Đã lưu phiếu ${doc.code}`)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Lưu thất bại')
    }
  }

  return (
    <div className='grid gap-2 md:grid-cols-[1fr_1fr_2fr_auto] md:items-end'>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Người nhập</span>
        <DocSearchSelect ariaLabel='Người nhập' placeholder='Chọn người nhập' options={options} value={v.receiverId}
          onChange={(receiverId) => setV((x) => ({ ...x, receiverId }))} />
      </label>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Ngày nhập</span>
        <Input type='datetime-local' className='h-8' value={v.receiptDate}
          onChange={(e) => e.target.value && setV((x) => ({ ...x, receiptDate: e.target.value }))} />
      </label>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Ghi chú</span>
        <Textarea rows={1} maxLength={500} className='min-h-8 resize-none' value={v.note}
          onChange={(e) => setV((x) => ({ ...x, note: e.target.value }))} />
      </label>
      <Button size='sm' disabled={!changed || update.isPending} onClick={() => void save()}>
        <Save className='size-4' /> Lưu
      </Button>
    </div>
  )
}
