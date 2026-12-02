import type { Control } from 'react-hook-form'
import { BRANCH_STATUS_LABELS, type CreateDrugCategoryInput } from '@/api/contract'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { NumberInput } from '@/components/number-input'
import { SelectDropdown } from '@/components/select-dropdown'

/** Radix Select không nhận value rỗng nên dùng sentinel cho "không có nhóm cha". */
const NO_PARENT = '__none__'

type Props = {
  control: Control<CreateDrugCategoryInput>
  /** Nhóm được chọn làm cha, `depth` để thụt lề theo cấp. */
  parentOptions: { value: string; label: string; depth: number }[]
}

export function DrugCategoriesFormFields({ control, parentOptions }: Props) {
  return (
    <>
      <FormField
        control={control}
        name='name'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Tên nhóm *</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='code'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Mã nhóm</FormLabel>
            <FormControl>
              <Input placeholder='THUOC_KE_DON' {...field} />
            </FormControl>
            <FormDescription>Tuỳ chọn. Tự viết hoa; chỉ chữ không dấu, số, - và _</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className='grid grid-cols-2 gap-4'>
        <FormField
          control={control}
          name='sortOrder'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Thứ tự</FormLabel>
              <FormControl>
                <NumberInput
                  min={0}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value}
                  onValueChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name='status'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Trạng thái</FormLabel>
              <SelectDropdown
                isControlled
                className='w-full'
                defaultValue={field.value}
                onValueChange={field.onChange}
                items={(['ACTIVE', 'INACTIVE'] as const).map((s) => ({
                  value: s, label: BRANCH_STATUS_LABELS[s],
                }))}
              />
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={control}
        name='parentId'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Nhóm cha</FormLabel>
            <SelectDropdown
              isControlled
              className='w-full'
              defaultValue={field.value ?? NO_PARENT}
              onValueChange={(v) => field.onChange(v === NO_PARENT ? null : v)}
              items={[{ value: NO_PARENT, label: 'Không có (nhóm gốc)' }, ...parentOptions]}
            />
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
