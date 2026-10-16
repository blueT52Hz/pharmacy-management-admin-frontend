import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { createCustomerSchema, type CreateCustomerInput, type Customer } from '@/api/contract'
import { useCustomerGroups } from '@/api/hooks/use-customer-groups'
import { useCreateCustomer, useUpdateCustomer } from '@/api/hooks/use-customers'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import {
  BirthdayField, FormSectionTitle, GenderField, GroupField, ProvinceField, TextField, TypeField,
} from './customer-form-fields'
import { EMPTY_CUSTOMER_INPUT, toInput } from './customer-form-values'

/** Lỗi 409/400 của server → gắn vào đúng ô. */
const FIELD_OF_ERROR: Record<string, keyof CreateCustomerInput> = {
  DUPLICATE_CODE: 'code',
  DUPLICATE_PHONE: 'phone',
  DUPLICATE_TAX_CODE: 'taxCode',
  GROUP_NOT_FOUND: 'groupId',
}

/** Form Tạo/Sửa KH kiểu KiotViet. Chỉ Tên bắt buộc; Mã trống = tự sinh (tạo) / giữ mã cũ (sửa). */
export function CustomerFormDialog({ open, onOpenChange, customer, onCreated }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  customer?: Customer
  /** Gọi sau khi TẠO mới thành công. */
  onCreated?: (customer: Customer) => void
}) {
  const create = useCreateCustomer()
  const update = useUpdateCustomer()
  const { data: groups = [], isSuccess: groupsLoaded } = useCustomerGroups()
  const form = useForm<CreateCustomerInput>({ resolver: zodResolver(createCustomerSchema), defaultValues: EMPTY_CUSTOMER_INPUT })

  // Mỗi lần mở: nạp lại từ KH đang sửa (hoặc form trống).
  useEffect(() => {
    if (open) form.reset(customer ? toInput(customer) : EMPTY_CUSTOMER_INPUT)
  }, [open, customer, form])

  // Nhóm đang chọn vừa bị xoá (ở bộ lọc / tab khác) → về "Chưa có nhóm" và báo ngay dưới ô.
  const groupId = form.watch('groupId')
  useEffect(() => {
    if (!open || !groupsLoaded || !groupId || groups.some((g) => g.id === groupId)) return
    form.setValue('groupId', null)
    form.setError('groupId', { message: 'Nhóm vừa chọn đã bị xoá, đã chuyển về "Chưa có nhóm"' })
  }, [open, groupsLoaded, groupId, groups, form])

  const isCompany = form.watch('type') === 'company'

  const onSubmit = async (input: CreateCustomerInput) => {
    // Cá nhân không có "Tên đơn vị" — không lưu giá trị còn sót khi đổi qua lại.
    const body = isCompany ? input : { ...input, companyName: '' }
    try {
      if (customer) {
        await update.mutateAsync({ id: customer.id, input: body })
        toast.success('Đã cập nhật khách hàng')
      } else {
        const saved = await create.mutateAsync(body)
        toast.success(`Đã tạo khách hàng ${saved.code}`)
        onCreated?.(saved)
      }
      onOpenChange(false)
    } catch (error) {
      const e = getApiError(error)
      const field = e ? FIELD_OF_ERROR[e.code] : undefined
      if (field && e) form.setError(field, { message: e.message })
      // Server gắn details[].path = ['birthday'] cho ngày sinh tương lai.
      else if (e?.code === 'VALIDATION_ERROR' && JSON.stringify(e.details ?? '').includes('"birthday"'))
        form.setError('birthday', { message: 'Ngày sinh không hợp lệ' })
      else toast.error(e?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>{customer ? 'Sửa khách hàng' : 'Tạo khách hàng'}</DialogTitle>
          <DialogDescription>Chỉ Tên là bắt buộc. Để trống Mã để hệ thống tự sinh.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id='customer-form' onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <TextField form={form} name='name' label='Tên khách hàng' placeholder='Bắt buộc' required />
              <TextField form={form} name='code' label='Mã khách hàng' placeholder='Tự động' />
            </div>
            <div className='grid gap-4 sm:grid-cols-3'>
              <TextField form={form} name='phone' label='Điện thoại' />
              <BirthdayField form={form} />
              <GenderField form={form} />
            </div>
            <TextField form={form} name='email' label='Email' placeholder='email@gmail.com' />
            <FormSectionTitle>Địa chỉ</FormSectionTitle>
            <TextField form={form} name='address' label='Địa chỉ' placeholder='Nhập địa chỉ' />
            <div className='grid gap-4 sm:grid-cols-2'>
              <ProvinceField form={form} />
              <TextField form={form} name='ward' label='Phường/Xã' placeholder='Nhập Phường/Xã' />
            </div>
            <FormSectionTitle>Nhóm khách hàng, ghi chú</FormSectionTitle>
            <div className='grid gap-4 sm:grid-cols-2'>
              <GroupField form={form} groups={groups} />
              <TextField form={form} name='note' label='Ghi chú' placeholder='Nhập ghi chú' multiline />
            </div>
            <FormSectionTitle>Thông tin xuất hóa đơn</FormSectionTitle>
            <TypeField form={form} />
            <div className='grid gap-4 sm:grid-cols-2'>
              {isCompany && <TextField form={form} name='companyName' label='Tên đơn vị' placeholder='Nhập tên đơn vị' />}
              <TextField form={form} name='taxCode' label='Mã số thuế' placeholder='Nhập mã số thuế' />
              <TextField form={form} name='idNumber' label='Số CCCD/CMND' placeholder='Nhập số CCCD/CMND' />
            </div>
          </form>
        </Form>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Bỏ qua</Button>
          <Button type='submit' form='customer-form' disabled={create.isPending || update.isPending}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
