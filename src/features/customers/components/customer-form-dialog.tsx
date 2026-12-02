import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  createCustomerSchema, missingRequiredCustomerFields, type CreateCustomerInput, type Customer,
} from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useCustomerGroups } from '@/api/hooks/use-customer-groups'
import { useCreateCustomer, useLinkCustomerBranch, useUpdateCustomer } from '@/api/hooks/use-customers'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  BirthdayField, BranchField, FormSectionTitle, GenderField, GroupField, ProvinceField, TextField, TypeField,
} from './customer-form-fields'
import { EMPTY_CUSTOMER_INPUT, toInput } from './customer-form-values'

/** Lỗi 409/400 của server → gắn vào đúng ô. */
const FIELD_OF_ERROR: Record<string, keyof CreateCustomerInput> = {
  DUPLICATE_CODE: 'code',
  CUSTOMER_PHONE_EXISTS: 'phone',
  DUPLICATE_TAX_CODE: 'taxCode',
  GROUP_NOT_FOUND: 'groupId',
  INVALID_REFERENCE: 'groupId',
  BRANCH_NOT_ALLOWED: 'branchId',
}

/** Khách đã giữ SĐT (409 CUSTOMER_PHONE_EXISTS): BE trả `details { id, code, name, isDeleted }`. */
function existingCustomerOf(details: unknown): { id: string; name: string } | null {
  const d = details as { id?: unknown; name?: unknown; isDeleted?: unknown } | null | undefined
  if (!d || typeof d.id !== 'string' || typeof d.name !== 'string' || d.isDeleted === true) return null
  return { id: d.id, name: d.name }
}

/** `details` của VALIDATION_ERROR: [{ path: [field], message }] — chỉ lấy các ô có trong form. */
function fieldErrorsOf(details: unknown): { field: keyof CreateCustomerInput; message: string }[] {
  if (!Array.isArray(details)) return []
  return details.flatMap((d: { path?: unknown[]; message?: string }) => {
    const field = d?.path?.[0]
    return typeof field === 'string' && field in EMPTY_CUSTOMER_INPUT
      ? [{ field: field as keyof CreateCustomerInput, message: d.message ?? 'Không hợp lệ' }]
      : []
  })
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
  const link = useLinkCustomerBranch()
  /** Khách trùng SĐT đang chờ người dùng xác nhận "thêm vào chi nhánh này". */
  const [duplicate, setDuplicate] = useState<{ id: string; name: string } | null>(null)
  const { data: groups = [], isSuccess: groupsLoaded } = useCustomerGroups()
  const { data: branches = [] } = useBranches()
  const workingBranchId = useBranchStore((s) => s.selectedBranchId)
  const { settings } = useStoreSettings()
  const required = settings.customerRequiredFields
  // Ô Chi nhánh chỉ khi TẠO mà chưa có chi nhánh làm việc (tài khoản toàn chuỗi): BE cần biết chi nhánh liên kết.
  const showBranch = !customer && !workingBranchId
  // Trường bắt buộc theo Thiết lập → Khách hàng — cùng hàm server dùng để kiểm.
  const resolver = useMemo(
    () =>
      zodResolver(
        createCustomerSchema.superRefine((v, ctx) => {
          missingRequiredCustomerFields(v, required).forEach((m) =>
            ctx.addIssue({ code: 'custom', path: m.path, message: m.message })
          )
          if (showBranch && !v.branchId) ctx.addIssue({ code: 'custom', path: ['branchId'], message: 'Chọn chi nhánh' })
        })
      ),
    [required, showBranch]
  )
  const form = useForm<CreateCustomerInput>({ resolver, defaultValues: EMPTY_CUSTOMER_INPUT })

  // Mỗi lần mở: nạp lại từ KH đang sửa (hoặc form trống ở chi nhánh đang làm việc).
  useEffect(() => {
    if (open) form.reset(customer ? toInput(customer) : { ...EMPTY_CUSTOMER_INPUT, branchId: workingBranchId ?? '' })
  }, [open, customer, form]) // eslint-disable-line react-hooks/exhaustive-deps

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
      // Tạo mà SĐT đã có trong pool chung → hỏi thêm khách đó vào chi nhánh này thay vì báo lỗi.
      const existing = !customer && e?.code === 'CUSTOMER_PHONE_EXISTS' ? existingCustomerOf(e.details) : null
      if (existing) return setDuplicate(existing)
      const field = e ? FIELD_OF_ERROR[e.code] : undefined
      const fieldErrors = e?.code === 'VALIDATION_ERROR' ? fieldErrorsOf(e.details) : []
      // Ô Chi nhánh đang ẩn → lỗi gắn vào ô sẽ không ai thấy, báo bằng toast.
      if (field === 'branchId' && !showBranch && e) toast.error(e.message)
      else if (field && e) form.setError(field, { message: e.message })
      // Server gắn details[].path cho ngày sinh tương lai / trường bắt buộc còn trống.
      else if (fieldErrors.length > 0) fieldErrors.forEach((f) => form.setError(f.field, { message: f.message }))
      else toast.error(e?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  /** Xác nhận liên kết khách có sẵn với chi nhánh đang làm việc (POST /customer/:id/link-branch). */
  const linkExisting = async () => {
    if (!duplicate) return
    const target = duplicate
    setDuplicate(null)
    try {
      const linked = await link.mutateAsync(target.id)
      toast.success(`Đã thêm khách ${linked.name} vào chi nhánh này`)
      onCreated?.(linked)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Không thêm được khách vào chi nhánh')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>{customer ? 'Sửa khách hàng' : 'Tạo khách hàng'}</DialogTitle>
          <DialogDescription>Ô có dấu * là bắt buộc. Để trống Mã để hệ thống tự sinh.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id='customer-form' onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
            <div className={showBranch ? 'grid gap-4 sm:grid-cols-3' : 'grid gap-4 sm:grid-cols-2'}>
              <TextField form={form} name='name' label='Tên khách hàng' placeholder='Bắt buộc' required />
              <TextField form={form} name='code' label='Mã khách hàng' placeholder='Tự động' />
              {showBranch && <BranchField form={form} branches={branches} />}
            </div>
            <div className='grid gap-4 sm:grid-cols-3'>
              <TextField form={form} name='phone' label='Điện thoại' placeholder='Bắt buộc' required />
              <BirthdayField form={form} required={required.birthday} />
              <GenderField form={form} required={required.gender} />
            </div>
            <TextField form={form} name='email' label='Email' placeholder='email@gmail.com' required={required.email} />
            <FormSectionTitle>Địa chỉ</FormSectionTitle>
            <TextField form={form} name='address' label='Địa chỉ' placeholder='Nhập địa chỉ' required={required.address} />
            <div className='grid gap-4 sm:grid-cols-2'>
              <ProvinceField form={form} />
              <TextField form={form} name='ward' label='Phường/Xã' placeholder='Nhập Phường/Xã' />
            </div>
            <FormSectionTitle>Nhóm khách hàng, ghi chú</FormSectionTitle>
            <div className='grid gap-4 sm:grid-cols-2'>
              <GroupField form={form} groups={groups} required={required.groupId} />
              <TextField form={form} name='note' label='Ghi chú' placeholder='Nhập ghi chú' multiline />
            </div>
            <FormSectionTitle>Thông tin xuất hóa đơn</FormSectionTitle>
            <TypeField form={form} />
            <div className='grid gap-4 sm:grid-cols-3'>
              {isCompany && <TextField form={form} name='companyName' label='Tên đơn vị' placeholder='Nhập tên đơn vị' />}
              <TextField form={form} name='taxCode' label='Mã số thuế' placeholder='Nhập mã số thuế' />
              <TextField form={form} name='idNumber' label='Số CCCD/CMND' placeholder='Nhập số CCCD/CMND' />
            </div>
          </form>
        </Form>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button type='submit' form='customer-form' disabled={create.isPending || update.isPending}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
      <ConfirmDialog
        open={duplicate !== null}
        onOpenChange={(o) => !o && setDuplicate(null)}
        title='Khách đã có trong hệ thống'
        desc={`Khách đã có trong hệ thống: ${duplicate?.name ?? ''}. Thêm vào chi nhánh này?`}
        confirmText='Thêm vào chi nhánh'
        handleConfirm={linkExisting}
      />
    </Dialog>
  )
}
