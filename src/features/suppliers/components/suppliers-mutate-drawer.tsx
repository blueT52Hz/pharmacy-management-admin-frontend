import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  createSupplierSchema,
  type CreateSupplierInput,
  type Supplier,
} from '@/api/contract'
import {
  useCreateSupplier,
  useUpdateSupplier,
} from '@/api/hooks/use-suppliers'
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

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Supplier
}

const EMPTY: CreateSupplierInput = {
  code: '',
  name: '',
  taxCode: '',
  phone: '',
  address: '',
  contactPerson: '',
}

const FIELDS: { name: keyof CreateSupplierInput; label: string }[] = [
  { name: 'code', label: 'Mã nhà cung cấp' },
  { name: 'name', label: 'Tên nhà cung cấp' },
  { name: 'taxCode', label: 'Mã số thuế' },
  { name: 'phone', label: 'Điện thoại' },
  { name: 'address', label: 'Địa chỉ' },
  { name: 'contactPerson', label: 'Người liên hệ' },
]

export function SuppliersMutateDrawer({ open, onOpenChange, currentRow }: Props) {
  const isUpdate = !!currentRow
  const createSupplier = useCreateSupplier()
  const updateSupplier = useUpdateSupplier()

  const form = useForm<CreateSupplierInput>({
    resolver: zodResolver(createSupplierSchema),
    defaultValues: currentRow
      ? {
          code: currentRow.code,
          name: currentRow.name,
          taxCode: currentRow.taxCode,
          phone: currentRow.phone,
          address: currentRow.address,
          contactPerson: currentRow.contactPerson,
        }
      : EMPTY,
  })

  const onSubmit = async (data: CreateSupplierInput) => {
    try {
      if (currentRow) {
        await updateSupplier.mutateAsync({ id: currentRow.id, input: data })
      } else {
        await createSupplier.mutateAsync(data)
      }
      toast.success('Đã lưu nhà cung cấp')
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_CODE') {
        form.setError('code', { message: apiError.message })
      } else if (apiError?.code === 'DUPLICATE_TAX_CODE') {
        form.setError('taxCode', { message: apiError.message })
      } else {
        toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
      }
    }
  }

  const isPending = createSupplier.isPending || updateSupplier.isPending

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
          <SheetTitle>
            {isUpdate ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp'}
          </SheetTitle>
          <SheetDescription>
            {isUpdate
              ? 'Cập nhật thông tin nhà cung cấp. '
              : 'Nhập thông tin nhà cung cấp mới. '}
            Bấm Lưu khi hoàn tất.
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id='suppliers-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className='flex-1 space-y-5 overflow-y-auto px-4'
          >
            {FIELDS.map(({ name, label }) => (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{label} *</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </form>
        </Form>
        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Đóng</Button>
          </SheetClose>
          <Button form='suppliers-form' type='submit' disabled={isPending}>
            Lưu
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
