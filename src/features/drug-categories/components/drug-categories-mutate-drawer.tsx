import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  createDrugCategorySchema,
  type CreateDrugCategoryInput,
  type DrugCategory,
} from '@/api/contract'
import {
  useCreateDrugCategory,
  useDrugCategories,
  useUpdateDrugCategory,
} from '@/api/hooks/use-drug-categories'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { SelectDropdown } from '@/components/select-dropdown'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: DrugCategory
}

/** Radix Select không nhận value rỗng nên dùng sentinel cho "không có nhóm cha". */
const NO_PARENT = '__none__'

export function DrugCategoriesMutateDrawer({
  open,
  onOpenChange,
  currentRow,
}: Props) {
  const isUpdate = !!currentRow
  const { data: categories = [] } = useDrugCategories()
  const createCategory = useCreateDrugCategory()
  const updateCategory = useUpdateDrugCategory()

  const form = useForm<CreateDrugCategoryInput>({
    resolver: zodResolver(createDrugCategorySchema),
    defaultValues: currentRow
      ? { name: currentRow.name, parentId: currentRow.parentId }
      : { name: '', parentId: null },
  })

  // Loại chính nó và các nhóm đang là con của nó để không tạo được vòng ngay
  // trên UI (server vẫn chặn INVALID_PARENT phòng khi lọt).
  const parentOptions = categories
    .filter((c) => !currentRow || (c.id !== currentRow.id && c.parentId !== currentRow.id))
    .map((c) => ({ value: c.id, label: c.name }))

  const onSubmit = async (data: CreateDrugCategoryInput) => {
    try {
      if (currentRow) {
        await updateCategory.mutateAsync({ id: currentRow.id, input: data })
      } else {
        await createCategory.mutateAsync(data)
      }
      toast.success('Đã lưu nhóm thuốc')
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_NAME') {
        form.setError('name', { message: apiError.message })
      } else if (apiError?.code === 'INVALID_PARENT') {
        form.setError('parentId', { message: apiError.message })
      } else {
        toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
      }
    }
  }

  const isPending = createCategory.isPending || updateCategory.isPending

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
      }}
    >
      <SheetContent className='flex flex-col'>
        <SheetHeader className='text-start'>
          <SheetTitle>{isUpdate ? 'Sửa nhóm thuốc' : 'Thêm nhóm thuốc'}</SheetTitle>
          <SheetDescription>
            {isUpdate
              ? 'Cập nhật tên và nhóm cha. '
              : 'Nhập tên nhóm thuốc mới. '}
            Bấm Lưu khi hoàn tất.
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id='drug-categories-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className='flex-1 space-y-5 overflow-y-auto px-4'
          >
            <FormField
              control={form.control}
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
              control={form.control}
              name='parentId'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nhóm cha</FormLabel>
                  <SelectDropdown
                    isControlled
                    defaultValue={field.value ?? NO_PARENT}
                    onValueChange={(v) =>
                      field.onChange(v === NO_PARENT ? null : v)
                    }
                    items={[
                      { value: NO_PARENT, label: 'Không có (nhóm gốc)' },
                      ...parentOptions,
                    ]}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Đóng</Button>
          </SheetClose>
          <Button
            form='drug-categories-form'
            type='submit'
            disabled={isPending}
          >
            Lưu
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
