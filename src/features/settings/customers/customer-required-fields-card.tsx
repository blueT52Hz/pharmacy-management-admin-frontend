import { toast } from 'sonner'
import {
  CUSTOMER_REQUIRED_FIELD_LABELS, CUSTOMER_REQUIRED_FIELDS,
  type CustomerRequiredField, type CustomerRequiredFields, type UpdateStoreSettingsInput,
} from '@/api/contract'
import { getApiError } from '@/lib/get-api-error'
import { Switch } from '@/components/ui/switch'

/** Một dòng: nhãn trái, công tắc phải (như lưới KiotViet). */
function Row({ id, label, checked, disabled, onChange }: {
  id: string
  label: string
  checked: boolean
  disabled: boolean
  onChange?: (v: boolean) => void
}) {
  return (
    <div className='flex items-center justify-between gap-4 py-1.5'>
      <label htmlFor={id} className='text-sm'>{label}</label>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  )
}

/** "Thiết lập thông tin bắt buộc": Tên luôn bắt buộc (khoá); gạt trường khác là lưu ngay. */
export function CustomerRequiredFieldsCard({ value, disabled, update }: {
  value: CustomerRequiredFields
  disabled: boolean
  update: (input: UpdateStoreSettingsInput) => Promise<unknown>
}) {
  const toggle = async (field: CustomerRequiredField, on: boolean) => {
    try {
      await update({ customerRequiredFields: { ...value, [field]: on } })
      toast.success(`${on ? 'Đã đặt' : 'Đã bỏ'} bắt buộc ${CUSTOMER_REQUIRED_FIELD_LABELS[field]}`)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Lưu thiết lập thất bại')
    }
  }

  return (
    <div data-tour='settings-customers-required-fields' className='space-y-3 rounded-lg border p-4'>
      <div className='space-y-1'>
        <p className='text-sm font-medium'>Thiết lập thông tin bắt buộc</p>
        <p className='text-muted-foreground text-sm'>Thiết lập tính bắt buộc cho các trường thông tin khách hàng.</p>
        <p className='text-muted-foreground text-xs'>
          Khách hàng cũ còn thiếu thông tin vẫn bán hàng bình thường, chỉ phải bổ sung khi sửa.
        </p>
      </div>
      <div className='grid gap-x-10 sm:grid-cols-2'>
        <Row id='required-name' label='Tên khách hàng' checked disabled />
        {CUSTOMER_REQUIRED_FIELDS.map((f) => (
          <Row key={f} id={`required-${f}`} label={CUSTOMER_REQUIRED_FIELD_LABELS[f]} checked={value[f]}
            disabled={disabled} onChange={(v) => void toggle(f, v)} />
        ))}
      </div>
    </div>
  )
}
