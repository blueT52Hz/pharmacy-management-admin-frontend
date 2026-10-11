import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  createCustomerSchema,
  type CreateCustomerInput,
  type Customer,
} from '@/api/contract'
import {
  useCreateCustomer,
  useUpdateCustomer,
} from '@/api/hooks/use-customers'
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
import { Textarea } from '@/components/ui/textarea'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Customer
}

const EMPTY: CreateCustomerInput = {
  name: '',
  phone: undefined,
  address: undefined,
  note: undefined,
}

const FIELDS: {
  name: keyof CreateCustomerInput
  label: string
  required?: boolean
  multiline?: boolean
}[] = [
  { name: 'name', label: 'Tên khách hàng', required: true },
  { name: 'phone', label: 'Điện thoại' },
  { name: 'address', label: 'Địa chỉ' },
  { name: 'note', label: 'Ghi chú', multiline: true },
]

export function CustomersMutateDrawer({ open, onOpenChange, currentRow }: Props) {
  const isUpdate = !!currentRow
  const createCustomer = useCreateCustomer()
  const updateCustomer = useUpdateCustomer()

  const form = useForm<CreateCustomerInput>({
    resolver: zodResolver(createCustomerSchema),
    defaultValues: currentRow
      ? {
          name: currentRow.name,
          phone: currentRow.phone,
          address: currentRow.address,
          note: currentRow.note,
        }
      : EMPTY,
  })

  const onSubmit = async (data: CreateCustomerInput) => {
    try {
      if (currentRow) {
        await updateCustomer.mutateAsync({ id: currentRow.id, input: data })
      } else {
        await createCustomer.mutateAsync(data)
      }
      toast.success('Đã lưu khách hàng')
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_PHONE') {
        form.setError('phone', { message: apiError.message })
      } else {
        toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
      }
    }
  }

  const isPending = createCustomer.isPending || updateCustomer.isPending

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
          <SheetTitle>{isUpdate ? 'Sửa khách hàng' : 'Thêm khách hàng'}</SheetTitle>
          <SheetDescription>
            {isUpdate
              ? 'Cập nhật thông tin khách hàng. '
              : 'Nhập thông tin khách hàng mới. '}
            Bấm Lưu khi hoàn tất.
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id='customers-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className='flex-1 space-y-5 overflow-y-auto px-4'
          >
            {FIELDS.map(({ name, label, required, multiline }) => (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => {
                  // Ô trống phải ra undefined (không phải '') vì các trường này
                  // optional trong contract và server kiểm tra trùng số điện thoại.
                  const props = {
                    name: field.name,
                    ref: field.ref,
                    onBlur: field.onBlur,
                    value: field.value ?? '',
                  }
                  return (
                    <FormItem>
                      <FormLabel>
                        {label}
                        {required ? ' *' : ''}
                      </FormLabel>
                      <FormControl>
                        {multiline ? (
                          <Textarea
                            {...props}
                            onChange={(e) =>
                              field.onChange(e.target.value || undefined)
                            }
                          />
                        ) : (
                          <Input
                            {...props}
                            onChange={(e) =>
                              field.onChange(e.target.value || undefined)
                            }
                          />
                        )}
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            ))}
          </form>
        </Form>
        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Đóng</Button>
          </SheetClose>
          <Button form='customers-form' type='submit' disabled={isPending}>
            Lưu
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
