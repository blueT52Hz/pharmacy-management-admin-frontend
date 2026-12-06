import type { UseFormReturn } from 'react-hook-form'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SPECIAL_CONTROL_TYPE_OPTIONS } from '@/api/contract/special-control-type'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { DrugFormSectionCard } from '@/features/drugs/components/drug-form-section-card'
import type { CatalogDrugFormValues } from './catalog-drug-form-schema'

type CatalogDrugForm = UseFormReturn<CatalogDrugFormValues>
type TextName = Exclude<keyof CatalogDrugFormValues, 'isPrescription' | 'specialControlType'>

/** Ô chữ một dòng (`multiline` = ô nhiều dòng cho các mục nội dung tờ HDSD). Dấu * cho trường bắt buộc. */
function TextInputField({ form, name, label, placeholder, required, multiline, disabled }: {
  form: CatalogDrugForm
  name: TextName
  label: string
  placeholder?: string
  required?: boolean
  multiline?: boolean
  disabled?: boolean
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>
            {label}
            {required && <span className='text-destructive'>*</span>}
          </FormLabel>
          <FormControl>
            {multiline
              ? <Textarea rows={3} {...field} disabled={disabled} />
              : <Input {...field} placeholder={placeholder} disabled={disabled} />}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** Các mục nội dung tờ HDSD (ô nhiều dòng), theo thứ tự thường gặp trên tờ hướng dẫn. */
const LEAFLET_SECTIONS: [TextName, string][] = [
  ['indications', 'Chỉ định'],
  ['dosage', 'Liều dùng, cách dùng'],
  ['contraindications', 'Chống chỉ định'],
  ['sideEffects', 'Tác dụng không mong muốn'],
  ['warnings', 'Thận trọng'],
  ['interactions', 'Tương tác thuốc'],
  ['pregnancyLactation', 'Phụ nữ có thai và cho con bú'],
  ['overdose', 'Quá liều'],
  ['storage', 'Bảo quản'],
]

/** Nhãn tiếng Việt của các trường tờ HDSD trích được, dùng khi liệt kê để đối chiếu. */
export const LEAFLET_FIELD_LABELS: Partial<Record<TextName, string>> = {
  registrationNumber: 'Số đăng ký',
  name: 'Tên thuốc',
  ingredients: 'Hoạt chất',
  strength: 'Hàm lượng',
  dosageFormText: 'Dạng bào chế',
  packagingSpec: 'Quy cách đóng gói',
  manufacturerName: 'Hãng sản xuất',
  shelfLife: 'Hạn dùng',
  ...Object.fromEntries(LEAFLET_SECTIONS),
}

type FieldsProps = {
  form: CatalogDrugForm
  disabled?: boolean
  /** Thẻ "Thông tin thuốc" chỉ đọc, không dấu * (gắn tờ HDSD vào thuốc đã có). */
  infoReadOnly?: boolean
  /** Ẩn thẻ "Nội dung tờ HDSD" (nội dung tờ hiện ở khối riêng). */
  hideLeafletSections?: boolean
}

/** Thân form thuốc tự thêm: thẻ "Thông tin thuốc" (lưới 4 cột như form hàng hoá) và thẻ "Nội dung tờ HDSD". */
export function CatalogDrugFormFields({ form, disabled, infoReadOnly, hideLeafletSections }: FieldsProps) {
  const text = (name: TextName, label: string, extra?: { placeholder?: string; required?: boolean }) => (
    <TextInputField
      form={form}
      name={name}
      label={label}
      disabled={disabled || infoReadOnly}
      {...extra}
      required={extra?.required && !infoReadOnly}
    />
  )
  return (
    // Số cột theo bề rộng khung chứa, không theo màn hình: khung form kéo hẹp được khi điền từ tờ HDSD.
    <div className='@container space-y-4'>
      <DrugFormSectionCard title='Thông tin thuốc'>
        <div className='space-y-3'>
          <div className='grid items-start gap-x-6 gap-y-3 @md:grid-cols-2 @3xl:grid-cols-4'>
            {text('name', 'Tên thuốc', { required: true })}
            {text('registrationNumber', 'Số đăng ký', { required: true, placeholder: 'VD: VD-12345-12' })}
            {text('ingredients', 'Hoạt chất', { required: true, placeholder: 'Nhiều hoạt chất cách nhau bằng "; "' })}
            {text('strength', 'Hàm lượng', { placeholder: 'VD: 500 mg' })}
            {text('dosageFormText', 'Dạng bào chế', { placeholder: 'VD: Viên nén bao phim' })}
            {text('packagingSpec', 'Quy cách đóng gói', { placeholder: 'VD: Hộp 10 vỉ x 10 viên' })}
            {text('route', 'Đường dùng', { placeholder: 'VD: Uống' })}
            {text('drugGroup', 'Nhóm thuốc')}
            {text('manufacturerName', 'Hãng sản xuất')}
            {text('countryOfOrigin', 'Nước sản xuất')}
            {text('shelfLife', 'Hạn dùng', { placeholder: 'VD: 36 tháng kể từ ngày sản xuất' })}
            <FormField
              control={form.control}
              name='specialControlType'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loại kiểm soát đặc biệt</FormLabel>
                  <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))} disabled={disabled || infoReadOnly}>
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {SPECIAL_CONTROL_TYPE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={String(o.value)}>
                          {o.value} - {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name='isPrescription'
            render={({ field }) => (
              <FormItem>
                <div className='flex items-center gap-2'>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} disabled={disabled || infoReadOnly} />
                  </FormControl>
                  <FormLabel className='font-normal'>Thuốc kê đơn</FormLabel>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </DrugFormSectionCard>
      {!hideLeafletSections && <DrugFormSectionCard title='Nội dung tờ HDSD'>
        <div className='grid gap-x-6 gap-y-3 @2xl:grid-cols-2'>
          {LEAFLET_SECTIONS.map(([name, label]) => (
            <TextInputField key={name} form={form} name={name} label={label} multiline disabled={disabled} />
          ))}
        </div>
      </DrugFormSectionCard>}
    </div>
  )
}
