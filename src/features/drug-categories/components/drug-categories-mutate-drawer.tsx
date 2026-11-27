import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  BRANCH_STATUS_LABELS,
  createDrugCategorySchema,
  type CreateDrugCategoryInput,
  type DrugCategory,
  type DrugCategoryPayload,
} from '@/api/contract'
import {
  useCreateDrugCategory,
  useDrugCategories,
  useUpdateDrugCategory,
} from '@/api/hooks/use-drug-categories'
import {
  buildCategoryTree,
  descendantCategoryIds,
  flattenTree,
} from '@/lib/category-tree'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { NumberInput } from '@/components/number-input'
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
import { SCROLL_BODY, SCROLL_SHEET_CONTENT } from '@/components/ui/scroll-layout'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: DrugCategory
  /** Nhóm cha điền sẵn khi tạo nhóm con từ cây. */
  presetParentId?: string | null
}

/** Radix Select không nhận value rỗng nên dùng sentinel cho "không có nhóm cha". */
const NO_PARENT = '__none__'

const emptyValues = (parentId: string | null): CreateDrugCategoryInput => ({
  code: '', name: '', parentId, sortOrder: 0, status: 'ACTIVE',
})

/** PATCH chỉ gửi trường đã đổi; mã xoá trắng → `null`. */
function changedFields(v: CreateDrugCategoryInput, init: CreateDrugCategoryInput): DrugCategoryPayload {
  const out: DrugCategoryPayload = {}
  if (v.code !== init.code) out.code = v.code || null
  if (v.name !== init.name) out.name = v.name
  if (v.parentId !== init.parentId) out.parentId = v.parentId
  if (v.sortOrder !== init.sortOrder) out.sortOrder = v.sortOrder
  if (v.status !== init.status) out.status = v.status
  return out
}

export function DrugCategoriesMutateDrawer({
  open,
  onOpenChange,
  currentRow,
  presetParentId = null,
}: Props) {
  const isUpdate = !!currentRow
  const { data: categories = [] } = useDrugCategories()
  const createCategory = useCreateDrugCategory()
  const updateCategory = useUpdateDrugCategory()

  const initial: CreateDrugCategoryInput = currentRow
    ? {
        code: currentRow.code ?? '', name: currentRow.name, parentId: currentRow.parentId,
        sortOrder: currentRow.sortOrder, status: currentRow.status,
      }
    : emptyValues(presetParentId)

  const form = useForm<CreateDrugCategoryInput>({
    resolver: zodResolver(createDrugCategorySchema),
    defaultValues: initial,
  })

  // Drawer tạo luôn mounted nên defaultValues chỉ chạy 1 lần: nạp lại nhóm cha mỗi lần mở.
  useEffect(() => {
    if (open && !currentRow) form.reset(emptyValues(presetParentId))
  }, [open, currentRow, presetParentId, form])

  // Loại chính nó và MỌI nhóm con cháu để không tạo được vòng ngay trên UI
  // (server vẫn chặn INVALID_PARENT phòng khi lọt). Tên thụt lề theo cấp (dùng nbsp
  // vì khoảng trắng thường bị HTML gộp).
  const excluded = currentRow
    ? descendantCategoryIds(categories, [currentRow.id])
    : null
  const parentOptions = flattenTree(buildCategoryTree(categories))
    .filter((c) => !excluded?.has(c.id))
    .map((c) => ({
      value: c.id,
      label: c.name,
      depth: c.depth,
    }))

  const onSubmit = async (data: CreateDrugCategoryInput) => {
    try {
      if (currentRow) {
        const input = changedFields(data, initial)
        // Không đổi gì: khỏi gọi API (BE từ chối body rỗng).
        if (Object.keys(input).length > 0) {
          await updateCategory.mutateAsync({ id: currentRow.id, input })
        }
      } else {
        await createCategory.mutateAsync({ ...data, code: data.code || undefined })
      }
      toast.success('Đã lưu nhóm hàng')
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_CODE') {
        form.setError('code', { message: 'Mã nhóm đã được dùng (kể cả nhóm đã xoá)' })
      } else if (apiError?.code === 'INVALID_REFERENCE') {
        // Nhóm cha không hợp lệ (không tồn tại / tạo vòng).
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
      <SheetContent className={SCROLL_SHEET_CONTENT}>
        <SheetHeader className='text-start'>
          <SheetTitle>{isUpdate ? 'Sửa nhóm hàng' : 'Thêm nhóm hàng'}</SheetTitle>
          <SheetDescription>
            {isUpdate
              ? 'Cập nhật tên và nhóm cha. '
              : 'Nhập tên nhóm hàng mới. '}
            Bấm Lưu khi hoàn tất.
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id='drug-categories-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className={`${SCROLL_BODY} space-y-5 px-4`}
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
                control={form.control}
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
                control={form.control}
                name='status'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Trạng thái</FormLabel>
                    <SelectDropdown
                      isControlled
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
            <Button variant='outline'>Huỷ</Button>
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
