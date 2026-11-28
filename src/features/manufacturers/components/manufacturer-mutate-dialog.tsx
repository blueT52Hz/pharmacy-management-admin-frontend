import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import type { Manufacturer } from '@/api/contract'
import { useCreateManufacturer, useUpdateManufacturer } from '@/api/hooks/use-manufacturers'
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
import { ManufacturerFormFields } from './manufacturer-form-fields'
import {
  manufacturerFormSchema, toCreateInput, toFormValues, toUpdateInput,
  type ManufacturerFormValues,
} from './manufacturer-form-schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Manufacturer
}

export function ManufacturerMutateDialog({ open, onOpenChange, currentRow }: Props) {
  const isCreate = !currentRow
  const initial = toFormValues(currentRow)
  const create = useCreateManufacturer()
  const update = useUpdateManufacturer()

  const form = useForm<ManufacturerFormValues>({
    resolver: zodResolver(manufacturerFormSchema),
    defaultValues: initial,
  })

  const close = () => {
    onOpenChange(false)
    form.reset()
  }

  const submit = async (values: ManufacturerFormValues) => {
    try {
      if (!currentRow) {
        const created = await create.mutateAsync(toCreateInput(values))
        toast.success(`Đã thêm nhà sản xuất ${created.name}`)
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
      // 1601: trùng tên chuẩn hoá ("Hãng đã tồn tại: <tên> (<mã>)") hoặc trùng mã (kể cả bản đã xoá mềm).
      if (apiError?.code === 'DUPLICATE_CODE') {
        const dupName = /^Hãng đã tồn tại/.test(apiError.message)
        form.setError(dupName ? 'name' : 'code', {
          message: dupName ? apiError.message : 'Mã nhà sản xuất đã được dùng (kể cả bản đã xoá)',
        })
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
          <DialogTitle>{currentRow ? `Sửa ${currentRow.name}` : 'Thêm nhà sản xuất'}</DialogTitle>
          <DialogDescription>
            {isCreate
              ? 'Nhà sản xuất mới ở trạng thái đang hoạt động và chọn được ngay khi tạo hàng hoá.'
              : 'Để trống mã, quốc gia, địa chỉ hoặc ghi chú để xoá giá trị cũ.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='manufacturer-form'
            onSubmit={form.handleSubmit(submit)}
            className='relative grid max-h-[65vh] gap-4 overflow-y-auto px-1 sm:grid-cols-2'
          >
            <ManufacturerFormFields control={form.control} />
          </form>
        </Form>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={close}>
            Đóng
          </Button>
          <Button
            form='manufacturer-form'
            type='submit'
            disabled={create.isPending || update.isPending}
          >
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
