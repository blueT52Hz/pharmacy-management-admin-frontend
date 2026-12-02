import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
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
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { DrugCategoriesFormFields } from './drug-categories-form-fields'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: DrugCategory
  /** Nhóm cha điền sẵn khi tạo nhóm con từ cây. */
  presetParentId?: string | null
}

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

export function DrugCategoriesMutateDialog({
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

  // Hộp thoại tạo luôn mounted nên defaultValues chỉ chạy 1 lần: nạp lại nhóm cha mỗi lần mở.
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
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
      }}
    >
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>{isUpdate ? 'Sửa nhóm hàng' : 'Thêm nhóm hàng'}</DialogTitle>
          <DialogDescription>
            {isUpdate
              ? 'Cập nhật tên và nhóm cha. '
              : 'Nhập tên nhóm hàng mới. '}
            Bấm Lưu khi hoàn tất.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='drug-categories-form'
            onSubmit={form.handleSubmit(onSubmit)}
            // 16rem ≈ tiêu đề + chân + padding: màn rất thấp chỉ thân form cuộn, nút Lưu không bị đẩy khuất.
            className='max-h-[min(65vh,calc(100dvh-16rem))] space-y-5 overflow-y-auto px-1'
          >
            <DrugCategoriesFormFields control={form.control} parentOptions={parentOptions} />
          </form>
        </Form>
        <DialogFooter className='gap-2'>
          <DialogClose asChild>
            <Button variant='outline'>Huỷ</Button>
          </DialogClose>
          <Button
            form='drug-categories-form'
            type='submit'
            disabled={isPending}
          >
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
