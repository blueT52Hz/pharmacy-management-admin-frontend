import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { normalizeVnPhone } from '@/api/adapters/be-order-payload'
import { useAttachOrderCustomer } from '@/api/hooks/use-health-records'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  orderId: string
  orderCode: string
  /** Gọi sau khi gắn xong (đơn trên màn đã cũ, caller đóng chi tiết để mở lại từ dữ liệu mới). */
  onAttached: () => void
}

/**
 * "Gắn khách" cho đơn bán khách lẻ: nhập SĐT (bắt buộc, SĐT VN), tên (tuỳ chọn, chỉ dùng khi SĐT chưa có hồ sơ).
 * BE tìm hoặc tạo khách theo SĐT, liên kết với chi nhánh của đơn và chuyển bệnh sử đã khai trong đơn về khách đó.
 */
export function AttachCustomerDialog({ open, onOpenChange, orderId, orderCode, onAttached }: Props) {
  const attach = useAttachOrderCustomer()
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const normalized = normalizeVnPhone(phone)
  const phoneError = phone.trim() !== '' && !normalized

  useEffect(() => {
    if (open) {
      setPhone('')
      setName('')
    }
  }, [open])

  const submit = async () => {
    if (!normalized) return
    try {
      const res = await attach.mutateAsync({ orderId, input: { phone: normalized, name } })
      toast.success(
        `Đã gắn khách ${res.customer.name}${res.movedHealthRecords > 0 ? `, chuyển ${res.movedHealthRecords} bản bệnh sử` : ''}`
      )
      onOpenChange(false)
      onAttached()
    } catch (e) {
      const err = getApiError(e)
      // 1904: người khác vừa gắn khách cho đơn này.
      if (err?.code === 'ORDER_CUSTOMER_ALREADY_ATTACHED') toast.error('Đơn đã có khách')
      else toast.error(err?.message ?? (e instanceof Error ? e.message : 'Không gắn được khách'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Gắn khách cho đơn {orderCode}</DialogTitle>
          <DialogDescription>
            Đơn đang bán cho khách lẻ. Nhập SĐT để gắn khách; bệnh sử khai trong đơn sẽ chuyển về khách đó.
          </DialogDescription>
        </DialogHeader>
        <div className='space-y-3'>
          <div className='space-y-1.5'>
            <Label htmlFor='attach-phone'>Số điện thoại *</Label>
            <Input id='attach-phone' inputMode='tel' autoComplete='off' value={phone} disabled={attach.isPending}
              aria-invalid={phoneError} placeholder='0912345678' onChange={(e) => setPhone(e.target.value)} />
            {phoneError && <p className='text-destructive text-sm'>Số điện thoại không hợp lệ</p>}
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='attach-name'>Tên khách <span className='text-muted-foreground font-normal'>(tuỳ chọn)</span></Label>
            <Input id='attach-name' autoComplete='off' maxLength={150} value={name} disabled={attach.isPending}
              placeholder='Chỉ dùng khi SĐT chưa có hồ sơ' onChange={(e) => setName(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={attach.isPending}>Huỷ</Button>
          <Button onClick={submit} disabled={!normalized || attach.isPending}>Gắn khách</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
