import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { useManufacturers } from '@/api/hooks/use-manufacturers'
import { FieldHint } from '@/components/field-hint'
import { FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TextField, type DrugForm } from './drug-form-inputs'

/** Radix Select không nhận value rỗng → dùng giá trị giữ chỗ cho "không chọn". */
const NONE = '__none__'

/** Chọn nhà sản xuất của BE (ACTIVE + nhà đang gán) — lưu `manufacturerId`, đồng bộ tên vào `manufacturer`. */
function BeManufacturerSelect({ form }: { form: DrugForm }) {
  const { data: manufacturers = [] } = useManufacturers()
  return (
    <FormField
      control={form.control}
      name='manufacturerId'
      render={({ field }) => {
        const current = field.value ?? null
        const options = manufacturers
          .filter((m) => m.status === 'ACTIVE' || m.id === current)
          .map((m) => ({ id: m.id, name: m.name }))
        // Nhà đang gán nhưng không còn trong danh sách (đã xoá) → vẫn hiện tên để không mất giá trị âm thầm.
        if (current && !options.some((m) => m.id === current)) {
          options.push({ id: current, name: form.getValues('manufacturer') || current })
        }
        return (
          <FormItem>
            <FormLabel>Hãng sản xuất</FormLabel>
            <Select
              // Giá trị đặt bằng code (điền theo thuốc trong danh mục, hãng vừa tạo) cùng lúc thêm mục mới: Radix
              // không vẽ lại nhãn → remount theo giá trị.
              key={current ?? NONE}
              value={current ?? NONE}
              onValueChange={(v) => {
                const picked = v === NONE ? undefined : options.find((m) => m.id === v)
                field.onChange(picked ? picked.id : null)
                // Tên chuỗi giữ cho các chỗ hiển thị còn đọc `manufacturer`.
                form.setValue('manufacturer', picked?.name ?? '', { shouldDirty: true })
              }}
            >
              <FieldHint label='Hãng sản xuất' value={options.find((m) => m.id === current)?.name} onlyWithValue>
                <SelectTrigger className='w-full' aria-label='Hãng sản xuất'>
                  <SelectValue placeholder='Chọn hãng sản xuất' />
                </SelectTrigger>
              </FieldHint>
              <SelectContent>
                <SelectItem value={NONE}>Không chọn</SelectItem>
                {options.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}

/** Hãng sản xuất: ô chọn khi BE thật, ô gõ tự do khi mock toàn phần. `locked` = điền từ DQG (chỉ mock). */
export function DrugFormManufacturerField({ form, locked }: { form: DrugForm; locked?: boolean }) {
  return isProductFromBe()
    ? <BeManufacturerSelect form={form} />
    : <TextField hint form={form} name='manufacturer' label='Hãng sản xuất' locked={locked} placeholder='Nhập hãng sản xuất' />
}
