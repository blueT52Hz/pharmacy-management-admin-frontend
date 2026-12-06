import { useWatch, type UseFormReturn } from 'react-hook-form'
import type { DrugLeafletDraftDetail } from '@/api/contract'
import type { CatalogDrugFormValues } from './catalog-drug-form-schema'
import type { LeafletSaveMode } from './use-catalog-drug-leaflet-prefill'

/** BE so số đăng ký sau khi bỏ khoảng trắng và viết hoa. */
const normalizeRegistration = (value: string) => value.replace(/\s+/g, '').toUpperCase()

type Props = { draft: DrugLeafletDraftDetail; mode: LeafletSaveMode; form: UseFormReturn<CatalogDrugFormValues> }

/** Ghi chú đầu form điền từ tờ HDSD: đang gắn vào thuốc nào, lệch số đăng ký, chưa trích được thông tin. */
export function LeafletFormNotice({ draft, mode, form }: Props) {
  const registration = useWatch({ control: form.control, name: 'registrationNumber' })
  const target = draft.targetDrug
  // Form `attach-update` bắt đầu từ số của thuốc; `attach` luôn là số của thuốc: chỉ so số máy đọc được trên tờ.
  const onLeaflet = draft.form?.drug.registrationNumber || (mode === 'attach' ? '' : registration)
  const mismatch =
    !!target?.registrationNumber &&
    !!onLeaflet &&
    normalizeRegistration(onLeaflet) !== normalizeRegistration(target.registrationNumber)
  if (!target && draft.form) return null
  return (
    <div className='space-y-1 text-sm'>
      {target && (
        <p>
          {mode === 'attach-update'
            ? `Cập nhật thuốc "${target.name}" theo tờ HDSD rồi gắn tờ vào thuốc.`
            : `Gắn tờ HDSD vào thuốc "${target.name}". Thông tin thuốc giữ nguyên, nội dung tờ HDSD ở dưới sửa được trước khi gắn.`}
        </p>
      )}
      {mismatch && (
        <p role='alert' className='text-amber-700 dark:text-amber-400'>
          Số đăng ký trên tờ ({onLeaflet}) khác số của thuốc ({target?.registrationNumber}). Kiểm tra đúng tờ trước khi lưu.
        </p>
      )}
      {!draft.form && (
        <p className='text-muted-foreground'>
          {mode === 'attach' ? 'Chưa có thông tin trích từ tờ HDSD.' : 'Chưa có thông tin trích từ tờ HDSD, hãy điền tay.'}
        </p>
      )}
    </div>
  )
}
