import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { z } from 'zod'
import { createSupplierSchema, type CreateSupplierInput, type Supplier } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useSupplierGroups } from '@/api/hooks/use-supplier-groups'
import { useCreateSupplier, useUpdateSupplier } from '@/api/hooks/use-suppliers'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { BeCodeField, FormSectionTitle, GroupField, TextField } from './supplier-form-fields'

/** Luật BE `/supplier`: mã bắt buộc (≤30, chữ/số/-/_), điện thoại bắt buộc (≤20), người liên hệ ≤150. */
const beSupplierFormSchema = createSupplierSchema.extend({
  code: z.string().trim().min(1, 'Thiếu mã nhà cung cấp').max(30, 'Tối đa 30 ký tự')
    .regex(/^[A-Za-z0-9_-]+$/, 'Mã chỉ gồm chữ, số, dấu - và _'),
  phone: z.string().trim().min(1, 'Thiếu số điện thoại').max(20, 'Tối đa 20 ký tự'),
  contactPerson: z.string().trim().max(150, 'Tối đa 150 ký tự'),
})

const EMPTY: CreateSupplierInput = {
  code: '', name: '', phone: '', email: '', address: '', contactPerson: '',
  groupId: null, note: '', companyName: '', taxCode: '', idNumber: '',
}

/** Bản ghi → ô nhập (dùng cả cho sửa ghi chú tại chỗ ở tab Thông tin). */
export const toInput = (s: Supplier): CreateSupplierInput => ({
  code: s.code, name: s.name, phone: s.phone, email: s.email, address: s.address,
  contactPerson: s.contactPerson, groupId: s.groupId, note: s.note,
  companyName: s.companyName, taxCode: s.taxCode, idNumber: s.idNumber,
})

/** Form Tạo/Sửa NCC kiểu KiotViet. Chỉ Tên bắt buộc; Mã trống = tự sinh (tạo) / giữ mã cũ (sửa). */
export function SupplierFormDialog({ open, onOpenChange, supplier, onCreated }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  supplier?: Supplier
  /** Gọi sau khi TẠO mới thành công (vd. chọn luôn NCC vừa tạo ở phiếu nhập). */
  onCreated?: (supplier: Supplier) => void
}) {
  const beMode = isRealDomain('supplier')
  const create = useCreateSupplier()
  const update = useUpdateSupplier()
  const { data: groups = [], isSuccess: groupsLoaded } = useSupplierGroups()
  const form = useForm<CreateSupplierInput>({
    resolver: zodResolver(beMode ? beSupplierFormSchema : createSupplierSchema),
    defaultValues: EMPTY,
  })

  // Mỗi lần mở: nạp lại từ NCC đang sửa (hoặc form trống).
  useEffect(() => {
    if (open) form.reset(supplier ? toInput(supplier) : EMPTY)
  }, [open, supplier, form])

  // Nhóm đang chọn vừa bị xoá (ở bộ lọc / tab khác) → về "Chưa có nhóm" và báo ngay dưới ô.
  const groupId = form.watch('groupId')
  useEffect(() => {
    if (!open || !groupsLoaded || !groupId || groups.some((g) => g.id === groupId)) return
    form.setValue('groupId', null)
    form.setError('groupId', { message: 'Nhóm vừa chọn đã bị xoá, đã chuyển về "Chưa có nhóm"' })
  }, [open, groupsLoaded, groupId, groups, form])

  const onSubmit = async (raw: CreateSupplierInput) => {
    // Chế độ BE: mã luôn trim + IN HOA (BE cũng chuẩn hoá, làm trước để thông báo trùng mã đúng mã).
    const input = beMode ? { ...raw, code: raw.code.trim().toUpperCase() } : raw
    try {
      if (supplier) {
        const saved = await update.mutateAsync({ id: supplier.id, input })
        if (saved.unchanged) toast.info('Không có thay đổi')
        else toast.success('Đã lưu nhà cung cấp')
      } else {
        const saved = await create.mutateAsync(input)
        toast.success(`Đã tạo nhà cung cấp ${saved.code}`)
        onCreated?.(saved)
      }
      onOpenChange(false)
    } catch (error) {
      const e = getApiError(error)
      if (e?.code === 'DUPLICATE_CODE')
        form.setError('code', { message: beMode ? 'Mã đã được dùng (kể cả nhà cung cấp đã xoá)' : e.message })
      else if (e?.code === 'DUPLICATE_TAX_CODE') form.setError('taxCode', { message: e.message })
      else if (e?.code === 'GROUP_NOT_FOUND') form.setError('groupId', { message: e.message })
      else toast.error(e?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{supplier ? 'Sửa nhà cung cấp' : 'Tạo nhà cung cấp'}</DialogTitle>
          <DialogDescription>
            {beMode ? 'Bắt buộc: Tên, Mã (chữ, số, - hoặc _) và Điện thoại.' : 'Chỉ Tên là bắt buộc. Để trống Mã để hệ thống tự sinh.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id='supplier-form' onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <TextField form={form} name='name' label='Tên nhà cung cấp' placeholder='Bắt buộc' required />
              {beMode
                ? <BeCodeField form={form} />
                : <TextField form={form} name='code' label='Mã nhà cung cấp' placeholder='Tự động' />}
              <TextField form={form} name='phone' label='Điện thoại' required={beMode} />
              <TextField form={form} name='email' label='Email' placeholder='email@gmail.com' />
            </div>
            <FormSectionTitle>Địa chỉ</FormSectionTitle>
            <div className='grid gap-4 sm:grid-cols-2'>
              <TextField form={form} name='address' label='Địa chỉ' placeholder='Nhập địa chỉ' />
              <TextField form={form} name='contactPerson' label='Người liên hệ' />
            </div>
            <FormSectionTitle>Nhóm nhà cung cấp, ghi chú</FormSectionTitle>
            <div className='grid gap-4 sm:grid-cols-2'>
              <GroupField form={form} groups={groups} locked={beMode} />
              <TextField form={form} name='note' label='Ghi chú' placeholder='Nhập ghi chú' multiline />
            </div>
            <FormSectionTitle>Thông tin xuất hóa đơn</FormSectionTitle>
            <div className='grid gap-4 sm:grid-cols-3'>
              <TextField form={form} name='companyName' label='Tên công ty' placeholder='Nhập tên công ty' locked={beMode} />
              <TextField form={form} name='taxCode' label='Mã số thuế' placeholder='Nhập mã số thuế' />
              <TextField form={form} name='idNumber' label='Số CCCD/CMND' placeholder='Nhập số CCCD/CMND' locked={beMode} />
            </div>
          </form>
        </Form>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Bỏ qua</Button>
          <Button type='submit' form='supplier-form' disabled={create.isPending || update.isPending}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
