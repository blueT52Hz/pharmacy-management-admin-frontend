import type { ReactNode } from 'react'
import { CUSTOMER_GENDER_LABELS, CUSTOMER_TYPE_LABELS, type CustomerListItem } from '@/api/contract'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { useCan } from '@/hooks/use-can'
import { money } from '@/lib/format-money'
import { Badge } from '@/components/ui/badge'
import { birthdayText, dateOnly, fullAddress } from '../lib/customer-display'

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

/** Thẻ số liệu (Nợ hiện tại, Tổng bán…). */
const Stat = ({ label, value }: { label: string; value: number }) => (
  <div className='bg-background rounded-md border px-3 py-2'>
    <p className='text-muted-foreground text-xs'>{label}</p>
    <p className='text-base font-semibold tabular-nums'>{money(value)}</p>
  </div>
)

/** Tab "Thông tin" theo bố cục KiotViet; thao tác (Xóa/Chỉnh sửa/Ngừng) ở footer CustomerRowDetail. */
export function CustomerInfoTab({ customer: c }: { customer: CustomerListItem }) {
  const canSeeDebt = useCan('customer_debt:view')
  const byBranch = useStoreSettings().settings.customerByBranch
  const hasInvoice = Boolean(c.companyName || c.taxCode || c.idNumber)
  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center gap-3'>
        <div className='bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-semibold'>
          {c.name.trim().charAt(0).toUpperCase()}
        </div>
        <div className='flex flex-wrap items-baseline gap-x-3 gap-y-1'>
          <h3 className='text-lg font-semibold'>{c.name}</h3>
          <span className='text-muted-foreground text-sm'>{c.code}</span>
          {!c.isActive && <Badge variant='secondary' className='text-muted-foreground'>Ngừng hoạt động</Badge>}
        </div>
      </div>
      {/* Chi nhánh tạo chỉ có ý nghĩa khi bật "Quản lý KH theo chi nhánh" (tắt = KH dùng chung toàn chuỗi). */}
      <p className='text-muted-foreground flex flex-wrap gap-x-6 gap-y-1 text-sm'>
        {byBranch && <span>Chi nhánh tạo: <span className='text-foreground'>{c.branchName}</span></span>}
        <span>Người tạo: <span className='text-foreground'>{c.createdByName || '—'}</span></span>
        <span>Ngày tạo: <span className='text-foreground'>{dateOnly(c.createdAt)}</span></span>
        <span>Nhóm khách: {c.groupName ? <span className='text-foreground'>{c.groupName}</span> : 'Chưa có'}</span>
      </p>
      <div className='grid gap-x-6 gap-y-4 md:grid-cols-3'>
        <Field label='Điện thoại'>{c.phone}</Field>
        <Field label='Sinh nhật'>{birthdayText(c.birthday)}</Field>
        <Field label='Giới tính'>{c.gender ? CUSTOMER_GENDER_LABELS[c.gender] : ''}</Field>
        <Field label='Email'>{c.email}</Field>
        <Field label='Loại khách'>{CUSTOMER_TYPE_LABELS[c.type]}</Field>
        <Field label='Địa chỉ'>{fullAddress(c)}</Field>
      </div>
      {hasInvoice && (
        <div className='space-y-2'>
          <p className='text-sm font-semibold'>Thông tin xuất hóa đơn</p>
          <div className='grid gap-x-6 gap-y-4 md:grid-cols-3'>
            {c.type === 'company' && <Field label='Tên đơn vị'>{c.companyName}</Field>}
            <Field label='Mã số thuế'>{c.taxCode}</Field>
            <Field label='Số CCCD/CMND'>{c.idNumber}</Field>
          </div>
        </div>
      )}
      <p className='text-sm whitespace-pre-wrap'>{c.note || <span className='text-muted-foreground'>Chưa có ghi chú</span>}</p>
      <div className='grid max-w-xl gap-3 sm:grid-cols-3'>
        {canSeeDebt && <Stat label='Nợ hiện tại' value={c.currentDebt} />}
        <Stat label='Tổng bán' value={c.totalSales} />
        <Stat label='Tổng bán trừ trả hàng' value={c.totalSalesNet} />
      </div>
    </div>
  )
}
