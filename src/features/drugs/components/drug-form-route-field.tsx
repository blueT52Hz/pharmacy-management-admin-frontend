import { toast } from 'sonner'
import { useCreateRoute, useRoutes } from '@/api/hooks/use-routes'
import { BeMissingNote } from '@/components/be-missing'
import { FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { isBeMissingName } from './be-missing-field'
import { CatalogPickerWithCreate } from './catalog-picker-with-create'
import { reportCatalogCreateError } from './drug-form-errors'
import type { DrugForm } from './drug-form-inputs'

/** Ô Đường dùng (bắt buộc với thuốc) — chọn từ danh mục hoặc tạo mới inline. Chế độ BE: khoá (BE chưa có). */
export function DrugFormRouteField({ form }: { form: DrugForm }) {
  const { data: routes = [] } = useRoutes()
  const createRoute = useCreateRoute()
  const beMissing = isBeMissingName('routeId')

  const onCreate = async (name: string) => {
    try {
      const route = await createRoute.mutateAsync({ name })
      toast.success(`Đã thêm đường dùng "${route.name}"`)
      return route
    } catch (error) {
      // Trùng tên → hiện dưới ô; lỗi khác → toast.
      reportCatalogCreateError(form, 'routeId', error, 'Không tạo được đường dùng')
      return null
    }
  }

  return (
    <FormField
      control={form.control}
      name='routeId'
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>Đường dùng{!beMissing && ' *'}</FormLabel>
          <CatalogPickerWithCreate
            items={routes}
            value={field.value ? [field.value] : []}
            onChange={(ids) => {
              // Xoá lỗi server cũ (DUPLICATE_NAME) khi đã chọn được mục.
              form.clearErrors('routeId')
              field.onChange(ids[0])
            }}
            placeholder='Chọn đường dùng'
            onCreate={beMissing ? undefined : onCreate}
            disabled={beMissing}
            invalid={!!fieldState.error}
          />
          <FormMessage />
          {beMissing && <BeMissingNote />}
        </FormItem>
      )}
    />
  )
}
