import { useState, type ReactNode } from 'react'
import { Check, Pencil, X } from 'lucide-react'
import { toast } from 'sonner'
import type { SupplierListItem } from '@/api/contract'
import { useUpdateSupplier } from '@/api/hooks/use-suppliers'
import { isSupplierFieldMissing } from '@/api/contract/be-missing-fields'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { illustrativeInt } from '@/lib/illustrative-values'
import { BeMissing } from '@/components/be-missing'
import { getApiError } from '@/lib/get-api-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { formatIsoDate } from '@/lib/format-display'
import { SupplierCreatorText, SupplierGroupText } from './supplier-be-display'
import { toInput } from './supplier-form-dialog'

const none = <span className='text-muted-foreground'>Chưa có</span>

/** Ô thông tin kiểu KiotViet: nhãn nhỏ trên, giá trị dưới, gạch chân. */
function Field({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className='min-w-0 border-b pb-2'>
      <p className='text-muted-foreground text-xs'>{label}</p>
      <p className='mt-1 text-sm break-words'>{children || none}</p>
    </div>
  )
}

/** Ghi chú sửa ngay tại chỗ (bút chì) như KiotViet — lưu bằng PUT cả bản ghi. */
function InlineNote({ supplier: s }: { supplier: SupplierListItem }) {
  const canEdit = useCan('supplier:update')
  const update = useUpdateSupplier()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(s.note)
  const save = async () => {
    try {
      const saved = await update.mutateAsync({ id: s.id, input: { ...toInput(s), note: text.trim() } })
      if (saved.unchanged) toast.info('Không có thay đổi')
      else toast.success('Đã lưu ghi chú')
      setEditing(false)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }
  if (editing) {
    return (
      <div className='flex items-start gap-2'>
        <Textarea rows={2} autoFocus aria-label='Ghi chú nhà cung cấp' value={text} onChange={(e) => setText(e.target.value)} className='bg-background' />
        <Button size='icon' className='size-8' aria-label='Lưu ghi chú' disabled={update.isPending} onClick={save}><Check className='size-4' /></Button>
        <Button size='icon' variant='ghost' className='size-8' aria-label='Bỏ sửa ghi chú' onClick={() => { setText(s.note); setEditing(false) }}><X className='size-4' /></Button>
      </div>
    )
  }
  return (
    <button type='button' disabled={!canEdit} onClick={() => { setText(s.note); setEditing(true) }}
      className='text-muted-foreground hover:text-foreground flex items-center gap-2 text-start text-sm disabled:cursor-default'>
      <Pencil className='size-4 shrink-0' />
      {s.note ? <span className='text-foreground whitespace-pre-wrap'>{s.note}</span> : 'Chưa có ghi chú'}
    </button>
  )
}

/** Tab "Thông tin" theo bố cục KiotViet; thao tác (Xóa/Chỉnh sửa/Ngừng) ở footer SupplierRowDetail. */
export function SupplierInfoTab({ supplier: s }: { supplier: SupplierListItem }) {
  const hasInvoice = Boolean(s.companyName || s.taxCode || s.idNumber)
  // Chế độ BE: tên công ty / CMND BE chưa có → luôn hiện, giá trị minh hoạ đỏ gạch ngang.
  const beMode = isRealDomain('supplier')
  const [showInvoice, setShowInvoice] = useState(false)
  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-baseline gap-x-3 gap-y-1'>
        <h3 className='text-lg font-semibold'>{s.name}</h3>
        <span className='text-muted-foreground text-sm'>{s.code}</span>
        {!s.isActive && <Badge variant='secondary' className='text-muted-foreground'>Ngừng hoạt động</Badge>}
      </div>
      <p className='text-muted-foreground flex flex-wrap gap-x-6 gap-y-1 text-sm'>
        <span>Người tạo: <span className='text-foreground'><SupplierCreatorText id={s.id} name={s.createdByName} /></span></span>
        <span>Ngày tạo: <span className='text-foreground'>{formatIsoDate(s.createdAt.slice(0, 10))}</span></span>
        <span>
          Nhóm nhà cung cấp:{' '}
          {s.groupName || isSupplierFieldMissing('groupName')
            ? <span className='text-foreground'><SupplierGroupText id={s.id} name={s.groupName} /></span>
            : 'Chưa có'}
        </span>
      </p>
      <div className='grid gap-x-6 gap-y-4 md:grid-cols-2'>
        <Field label='Điện thoại'>{s.phone}</Field>
        <Field label='Email'>{s.email}</Field>
        <Field label='Địa chỉ'>{s.address}</Field>
        <Field label='Người liên hệ'>{s.contactPerson}</Field>
      </div>
      {showInvoice || hasInvoice || beMode ? (
        <div className='grid gap-x-6 gap-y-4 md:grid-cols-3'>
          <Field label='Tên công ty'>
            {beMode ? <BeMissing>{`Công ty ${s.name}`}</BeMissing> : s.companyName}
          </Field>
          <Field label='Mã số thuế'>{s.taxCode}</Field>
          <Field label='Số CCCD/CMND'>
            {beMode ? <BeMissing>{String(illustrativeInt(`sup:${s.id}:idnum`, 100_000_000, 999_999_999))}</BeMissing> : s.idNumber}
          </Field>
        </div>
      ) : (
        <button type='button' className='text-primary text-sm hover:underline' onClick={() => setShowInvoice(true)}>
          Thêm thông tin xuất hóa đơn
        </button>
      )}
      <InlineNote key={s.id} supplier={s} />
    </div>
  )
}
