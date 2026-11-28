import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import type { Unit } from '@/api/contract'
import { useCreateUnit, useUpdateUnit } from '@/api/hooks/use-units'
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
import { UnitFormFields } from './unit-form-fields'
import {
  unitFormSchema, suggestUnitCode, toCreateInput, toFormValues, toUpdateInput, type UnitFormValues,
} from './unit-form-schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Unit
  /** Tạo nhanh từ nơi khác (vd. ô chọn đơn vị của hàng hoá): gọi sau khi tạo xong để tự chọn đơn vị mới. */
  onCreated?: (unit: Unit) => void
}

export function UnitMutateDialog({ open, onOpenChange, currentRow, onCreated }: Props) {
  const isCreate = !currentRow
  const initial = toFormValues(currentRow)
  const create = useCreateUnit()
  const update = useUpdateUnit()

  const form = useForm<UnitFormValues>({
    resolver: zodResolver(unitFormSchema),
    defaultValues: initial,
  })

  // Tạo mới: mã tự gợi ý theo tên cho đến khi người dùng tự gõ mã.
  useEffect(() => {
    if (!isCreate) return
    const sub = form.watch((v, { name }) => {
      if (name === 'name' && !form.getFieldState('code').isDirty) {
        form.setValue('code', suggestUnitCode(v.name ?? ''), { shouldValidate: form.formState.isSubmitted })
      }
    })
    return () => sub.unsubscribe()
  }, [form, isCreate])

  const close = () => {
    onOpenChange(false)
    form.reset()
  }

  const submit = async (values: UnitFormValues) => {
    try {
      if (!currentRow) {
        const created = await create.mutateAsync(toCreateInput(values))
        toast.success(`Đã thêm đơn vị ${created.name}`)
        onCreated?.(created)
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
      // Cột unique duy nhất là `code`; mã của đơn vị đã xoá mềm vẫn bị giữ.
      if (apiError?.code === 'DUPLICATE_CODE') {
        form.setError('code', { message: 'Mã đơn vị đã được dùng (kể cả đơn vị đã xoá)' })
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
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>{currentRow ? `Sửa ${currentRow.name}` : 'Thêm đơn vị tính'}</DialogTitle>
          <DialogDescription>
            {isCreate
              ? 'Đơn vị mới chọn được ngay khi tạo hàng hoá.'
              : 'Để trống ghi chú để xoá giá trị cũ.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='unit-form'
            onSubmit={(e) => {
              // Dialog nằm trong <form> của form hàng hoá (portal vẫn nổi sự kiện submit theo cây React).
              e.stopPropagation()
              return form.handleSubmit(submit)(e)
            }}
            className='relative grid max-h-[65vh] gap-4 overflow-y-auto px-1'
          >
            <UnitFormFields control={form.control} />
          </form>
        </Form>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={close}>
            Đóng
          </Button>
          <Button form='unit-form' type='submit' disabled={create.isPending || update.isPending}>
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
