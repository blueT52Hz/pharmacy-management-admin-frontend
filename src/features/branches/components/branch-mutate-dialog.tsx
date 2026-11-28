import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import type { Branch } from '@/api/contract'
import { useCreateBranch, useUpdateBranch } from '@/api/hooks/use-branches'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { BranchFormFields } from './branch-form-fields'
import {
  branchFormSchema, toCreateInput, toFormValues, toUpdateInput, type BranchFormValues,
} from './branch-form-schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Branch
}

export function BranchMutateDialog({ open, onOpenChange, currentRow }: Props) {
  const isCreate = !currentRow
  const initial = toFormValues(currentRow)
  const create = useCreateBranch()
  const update = useUpdateBranch()

  const form = useForm<BranchFormValues>({
    resolver: zodResolver(branchFormSchema),
    defaultValues: initial,
  })

  const close = () => {
    onOpenChange(false)
    form.reset()
  }

  const submit = async (values: BranchFormValues) => {
    try {
      if (!currentRow) {
        const created = await create.mutateAsync(toCreateInput(values))
        toast.success(`Đã thêm chi nhánh ${created.name}`)
      } else {
        const input = toUpdateInput(values, initial)
        // Không đổi gì: khỏi gọi API (BE từ chối body rỗng).
        if (Object.keys(input).length > 0) {
          await update.mutateAsync({ id: currentRow.id, input })
          toast.success(`Đã cập nhật ${values.name}`)
        }
      }
      close()
    } catch (error) {
      const apiError = getApiError(error)
      // Cột unique duy nhất là `code`; mã của chi nhánh đã xoá mềm vẫn bị giữ.
      if (apiError?.code === 'DUPLICATE_CODE') {
        form.setError('code', { message: 'Mã chi nhánh đã được dùng (kể cả chi nhánh đã xoá)' })
        return
      }
      toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
      }}
    >
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{currentRow ? `Sửa ${currentRow.name}` : 'Thêm chi nhánh'}</DialogTitle>
          <DialogDescription>
            {isCreate
              ? 'Chi nhánh mới ở trạng thái đang hoạt động và chọn được ngay ở ô chọn chi nhánh.'
              : 'Để trống email hoặc giờ mở cửa để xoá giá trị cũ.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='branch-form'
            onSubmit={form.handleSubmit(submit)}
            className='relative grid max-h-[65vh] gap-4 overflow-y-auto px-1 sm:grid-cols-2'
          >
            <BranchFormFields control={form.control} />
          </form>
        </Form>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button form='branch-form' type='submit' disabled={create.isPending || update.isPending}>
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
