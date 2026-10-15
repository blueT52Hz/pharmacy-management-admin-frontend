import { useState } from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import type { PurchaseReturnDetail } from '@/api/contract'
import { usePurchaseReturnStaff, useUpdatePurchaseReturnMeta } from '@/api/hooks/use-purchase-returns'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'
import { receiptToLocalInput } from '@/features/goods-receipts/editor/goods-receipt-draft'

/** Phiếu ĐÃ TRẢ (KiotViet): sửa Người trả, Thời gian, Ghi chú rồi "Lưu". Không đụng hàng/tiền. */
export function PurchaseReturnMetaEditor({ doc }: { doc: PurchaseReturnDetail }) {
  const { data: staff = [] } = usePurchaseReturnStaff(doc.branchId)
  const update = useUpdatePurchaseReturnMeta()
  const init = { returnerId: doc.returnerId, returnedAt: receiptToLocalInput(doc.returnedAt), note: doc.note ?? '' }
  const [v, setV] = useState(init)
  const changed = JSON.stringify(v) !== JSON.stringify(init)
  // Người trả cũ đã nghỉ vẫn hiện tên.
  const options = staff.map((u) => ({ value: u.id, label: u.fullName }))
  if (!options.some((o) => o.value === init.returnerId)) options.unshift({ value: init.returnerId, label: doc.returnerName || '—' })

  const save = async () => {
    try {
      await update.mutateAsync({ id: doc.id, input: { returnerId: v.returnerId, returnedAt: new Date(v.returnedAt).toISOString(), note: v.note.trim() || undefined } })
      toast.success(`Đã lưu phiếu ${doc.code}`)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Lưu thất bại')
    }
  }

  return (
    <div className='grid gap-2 md:grid-cols-[1fr_1fr_2fr_auto] md:items-end'>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Người trả</span>
        <DocSearchSelect ariaLabel='Người trả' placeholder='Chọn người trả' options={options} value={v.returnerId}
          onChange={(returnerId) => setV((x) => ({ ...x, returnerId }))} />
      </label>
      <label className='grid gap-1 text-xs'>
        <span className='text-muted-foreground'>Thời gian</span>
        <Input type='datetime-local' className='h-8' value={v.returnedAt}
          onChange={(e) => e.target.value && setV((x) => ({ ...x, returnedAt: e.target.value }))} />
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
