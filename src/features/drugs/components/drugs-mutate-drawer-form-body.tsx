import type { ReactNode } from 'react'
import type { FieldErrors } from 'react-hook-form'
import type { UpdateDrugInput } from '@/api/contract'
import { Form } from '@/components/ui/form'
import { SCROLL_BODY } from '@/components/ui/scroll-layout'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { DrugFormTab } from './drug-form-errors'
import { DrugFormDescriptionTab } from './drug-form-description-tab'
import type { DrugForm } from './drug-form-inputs'
import { UNDERLINE_TAB, UNDERLINE_TAB_LIST } from './underline-tabs-classes'

/**
 * Kích thước đo từ form Tạo thuốc của KiotViet: nhãn 12px chữ thường cách ô 4px,
 * ô nhập/chọn cao 32px bo 8px. Áp cho mọi ô trong form thay vì sửa từng component dùng chung.
 */
const KV_FORM_DENSITY = [
  '[&_[data-slot=form-label]]:text-xs [&_[data-slot=form-label]]:leading-4 [&_[data-slot=form-label]]:font-normal [&_[data-slot=form-item]]:gap-1',
  // Label thường (thẻ Tồn kho, Giá) cùng cỡ với FormLabel → ô cùng hàng thẳng nhau.
  '[&_[data-slot=label]]:text-xs [&_[data-slot=label]]:leading-4 [&_[data-slot=label]]:font-normal',
  // Input trong FormControl mang data-slot='form-control' nên chọn theo thẻ input.
  '[&_input]:h-8! [&_input]:rounded-[8px]',
  '[&_[data-slot=select-trigger]]:h-8! [&_[data-slot=select-trigger]]:rounded-[8px]',
  // Picker chọn nhiều (data-multiple) có chip bên trong → cao dần, không ép h-8.
  '[&_button[role=combobox]:not([data-multiple])]:h-8! [&_button[role=combobox]]:rounded-[8px]',
].join(' ')

type Props = {
  form: DrugForm
  tab: DrugFormTab
  onTabChange: (tab: DrugFormTab) => void
  onSubmit: (data: UpdateDrugInput) => unknown
  onInvalid: (errors: FieldErrors<UpdateDrugInput>) => void
  /** Nội dung tab "Thông tin" (`DrugFormInfoTab` đã gắn props của drawer). */
  infoTab: ReactNode
}

/** Thân form `drugs-form` của drawer thêm/sửa thuốc: hai tab Thông tin / Mô tả, chỉ phần này cuộn. */
export function DrugsMutateDrawerFormBody({ form, tab, onTabChange, onSubmit, onInvalid, infoTab }: Props) {
  return (
    <Form {...form}>
      <form
        id='drugs-form'
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
        className={`${SCROLL_BODY} px-6 pb-4 ${KV_FORM_DENSITY}`}
      >
        <Tabs value={tab} onValueChange={(v) => onTabChange(v as DrugFormTab)} className='gap-4'>
          {/* Dính đầu vùng cuộn để luôn chuyển tab được. */}
          <TabsList className={`${UNDERLINE_TAB_LIST} bg-background sticky top-0 z-10`}>
            <TabsTrigger value='info' className={UNDERLINE_TAB}>Thông tin</TabsTrigger>
            <TabsTrigger value='description' className={UNDERLINE_TAB}>
              Mô tả
              {(form.formState.errors.description || form.formState.errors.orderNote) && (
                <span className='bg-destructive ms-1 size-2 rounded-full' aria-label='Có lỗi' />
              )}
            </TabsTrigger>
          </TabsList>
          <TabsContent value='info'>{infoTab}</TabsContent>
          <TabsContent value='description'>
            <DrugFormDescriptionTab form={form} />
          </TabsContent>
        </Tabs>
      </form>
    </Form>
  )
}
