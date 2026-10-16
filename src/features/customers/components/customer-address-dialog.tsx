import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { createCustomerAddressSchema, type CreateCustomerAddressInput, type CustomerAddress } from '@/api/contract'
import { useCreateCustomerAddress, useUpdateCustomerAddress } from '@/api/hooks/use-customer-addresses'
import { getApiError } from '@/lib/get-api-error'
import { VN_PROVINCES } from '@/lib/vn-provinces'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type TextName = Exclude<keyof CreateCustomerAddressInput, 'province'>
const NONE = '__none'

const EMPTY: CreateCustomerAddressInput = { label: '', receiverName: '', phone: '', address: '', province: '', ward: '' }

const toInput = (a: CustomerAddress): CreateCustomerAddressInput => ({
  label: a.label,
  receiverName: a.receiverName,
  phone: a.phone,
  address: a.address,
  province: (VN_PROVINCES as readonly string[]).includes(a.province) ? (a.province as CreateCustomerAddressInput['province']) : '',
  ward: a.ward,
})

/** Thêm / sửa địa chỉ nhận hàng như KiotViet. `address` có = sửa. Chỉ "Địa chỉ nhận" bắt buộc. */
export function CustomerAddressDialog({ open, onOpenChange, customerId, address }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  customerId: string
  address?: CustomerAddress
}) {
  const create = useCreateCustomerAddress(customerId)
  const update = useUpdateCustomerAddress()
  const form = useForm<CreateCustomerAddressInput>({ resolver: zodResolver(createCustomerAddressSchema), defaultValues: EMPTY })

  useEffect(() => {
    if (open) form.reset(address ? toInput(address) : EMPTY)
  }, [open, address, form])

  const onSubmit = async (input: CreateCustomerAddressInput) => {
    try {
      if (address) await update.mutateAsync({ id: address.id, input })
      else await create.mutateAsync(input)
      toast.success(address ? 'Đã sửa địa chỉ nhận hàng' : 'Đã thêm địa chỉ nhận hàng')
      onOpenChange(false)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const text = (name: TextName, label: string, placeholder?: string, required?: boolean) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}{required && <span className='text-destructive'> *</span>}</FormLabel>
          <FormControl><Input placeholder={placeholder} {...field} /></FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{address ? 'Sửa địa chỉ nhận' : 'Thêm địa chỉ nhận mới'}</DialogTitle>
          <DialogDescription>Địa chỉ giao hàng của khách — dùng cho lọc "Khu vực giao hàng".</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id='customer-address-form' onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
            {text('label', 'Tên địa chỉ', 'Ví dụ: Nhà, Cơ quan')}
            <div className='grid gap-4 sm:grid-cols-2'>
              {text('receiverName', 'Tên người nhận')}
              {text('phone', 'Số điện thoại')}
            </div>
            {text('address', 'Địa chỉ nhận', 'Nhập địa chỉ', true)}
            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='province'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Khu vực</FormLabel>
                    <Select value={field.value || NONE} onValueChange={(v) => field.onChange(v === NONE ? '' : v)}>
                      <FormControl>
                        <SelectTrigger className='w-full'><SelectValue placeholder='Chọn Tỉnh/Thành phố' /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>Chưa chọn</SelectItem>
                        {VN_PROVINCES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {text('ward', 'Phường/Xã', 'Nhập Phường/Xã')}
            </div>
          </form>
        </Form>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Bỏ qua</Button>
          <Button type='submit' form='customer-address-form' disabled={create.isPending || update.isPending}>Xong</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
