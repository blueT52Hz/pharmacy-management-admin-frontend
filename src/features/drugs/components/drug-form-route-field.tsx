import { toast } from 'sonner'
import { useCreateRoute, useRoutes } from '@/api/hooks/use-routes'
import { FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { CatalogPickerWithCreate } from './catalog-picker-with-create'
import { reportCatalogCreateError } from './drug-form-errors'
import type { DrugForm } from './drug-form-inputs'

/** Ô Đường dùng (bắt buộc với thuốc) — chọn từ danh mục hoặc tạo mới inline. */
export function DrugFormRouteField({ form }: { form: DrugForm }) {
  const { data: routes = [] } = useRoutes()
  const createRoute = useCreateRoute()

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
          <FormLabel>Đường dùng *</FormLabel>
          <CatalogPickerWithCreate
            items={routes}
            value={field.value ? [field.value] : []}
            onChange={(ids) => {
              // Xoá lỗi server cũ (DUPLICATE_NAME) khi đã chọn được mục.
              form.clearErrors('routeId')
              field.onChange(ids[0])
            }}
            placeholder='Chọn đường dùng'
            onCreate={onCreate}
            invalid={!!fieldState.error}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
