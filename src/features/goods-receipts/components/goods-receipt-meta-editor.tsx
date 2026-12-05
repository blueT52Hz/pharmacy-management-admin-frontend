import { useState } from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { useGoodsReceiptStaff, useUpdateGoodsReceiptMeta } from '@/api/hooks/use-goods-receipts'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DateTimeInput } from '@/components/date-time-input'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'
import { receiptToLocalInput } from '../editor/goods-receipt-draft'
import { vnLocalInputToIso } from '@/lib/vn-time'

/**
 * Phiếu ĐÃ NHẬP (KiotViet): sửa Người nhập, Ngày nhập, Ghi chú rồi "Lưu". Không đụng hàng/tiền.
 * Chế độ BE: `PATCH /goods-receipt/:id/meta` (có nhật ký Trước/Sau).
 */
export function GoodsReceiptMetaEditor({ doc }: { doc: GoodsReceiptWithLines }) {
  return <MetaForm doc={doc} />
}

function MetaForm({ doc }: { doc: GoodsReceiptWithLines }) {
  const { data: staff = [] } = useGoodsReceiptStaff(doc.branchId)
  const update = useUpdateGoodsReceiptMeta()
  // BE: phiếu cũ có thể chưa có người nhập → để trống (không ép người tạo).
  const init = { receiverId: doc.receiverId ?? (isRealDomain('goods-receipt') ? '' : doc.createdBy), receiptDate: receiptToLocalInput(doc.receiptDate), note: doc.note ?? '' }
  const [v, setV] = useState(init)
  const changed = JSON.stringify(v) !== JSON.stringify(init)
  // Người nhập cũ đã nghỉ vẫn hiện tên.
  const options = staff.map((u) => ({ value: u.id, label: u.fullName }))
  if (init.receiverId && !options.some((o) => o.value === init.receiverId)) options.unshift({ value: init.receiverId, label: doc.receiverName || '-' })

  const save = async () => {
    try {
      await update.mutateAsync({ id: doc.id, input: { receiverId: v.receiverId || undefined, receiptDate: vnLocalInputToIso(v.receiptDate), note: v.note.trim() || undefined } })
      toast.success(`Đã lưu phiếu ${doc.code}`)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Lưu thất bại')
    }
  }

  return (
    <div className='grid gap-2 md:grid-cols-[1fr_1fr_2fr_auto] md:items-start'>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Người nhập</span>
        <DocSearchSelect ariaLabel='Người nhập' placeholder='Chọn người nhập' options={options} value={v.receiverId}
          onChange={(receiverId) => setV((x) => ({ ...x, receiverId }))} />
      </label>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Ngày nhập</span>
        <DateTimeInput size='sm' aria-label='Ngày nhập' value={v.receiptDate}
          onChange={(d) => d && setV((x) => ({ ...x, receiptDate: d }))} />
      </label>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Ghi chú</span>
        <Input className='h-8' aria-label='Ghi chú' maxLength={500} value={v.note}
          onChange={(e) => setV((x) => ({ ...x, note: e.target.value }))} />
      </label>
      <Button size='sm' className='self-end' disabled={!changed || update.isPending} onClick={() => void save()}>
        <Save className='size-4' /> Lưu
      </Button>
    </div>
  )
}
