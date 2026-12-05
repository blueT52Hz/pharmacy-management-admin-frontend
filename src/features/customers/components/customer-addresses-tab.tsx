import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { CustomerAddress, CustomerListItem } from '@/api/contract'
import { useCustomerAddresses, useDeleteCustomerAddress } from '@/api/hooks/use-customer-addresses'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { dateOnly, fullAddress } from '../lib/customer-display'
import { CustomerAddressDialog } from './customer-address-dialog'

/** Tab "Địa chỉ nhận hàng" như KiotViet: bảng địa chỉ + sửa/xoá từng dòng + nút "Địa chỉ mới". */
export function CustomerAddressesTab({ customer }: { customer: CustomerListItem }) {
  const canEdit = useCan('customer:update')
  const { data = [], isLoading, isError, refetch } = useCustomerAddresses(customer.id)
  const remove = useDeleteCustomerAddress()
  // undefined = đóng; null = thêm mới; có địa chỉ = sửa.
  const [editing, setEditing] = useState<CustomerAddress | null | undefined>(undefined)
  const [deleting, setDeleting] = useState<CustomerAddress | null>(null)

  const doDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success('Đã xoá địa chỉ nhận hàng')
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')
    }
    setDeleting(null)
  }

  if (isError)
    return (
      <div className='py-8 text-center text-sm'>
        <p className='text-destructive'>Không tải được địa chỉ nhận hàng</p>
        <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
      </div>
    )
  if (isLoading) return <Skeleton className='h-32' />

  return (
    <div className='space-y-2'>
      <div className='bg-background overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
              <th>Tên địa chỉ</th><th>Tên người nhận</th><th>Số điện thoại</th><th>Địa chỉ nhận</th><th>Ngày tạo</th>
              {canEdit && <th className='w-20' />}
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr className='border-t'>
                <td colSpan={canEdit ? 6 : 5} className='text-muted-foreground py-8 text-center'>Không tìm thấy kết quả nào phù hợp</td>
              </tr>
            ) : (
              data.map((a) => (
                <tr key={a.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                  <td>{a.label || '-'}</td>
                  <td>{a.receiverName || '-'}</td>
                  <td>{a.phone || '-'}</td>
                  <td>{fullAddress(a)}</td>
                  <td>{dateOnly(a.createdAt)}</td>
                  {canEdit && (
                    <td className='text-end whitespace-nowrap'>
                      <Button variant='ghost' size='icon' className='size-7' aria-label='Sửa địa chỉ' onClick={() => setEditing(a)}>
                        <Pencil className='size-3.5' />
                      </Button>
                      <Button variant='ghost' size='icon' className='text-destructive size-7' aria-label='Xoá địa chỉ' onClick={() => setDeleting(a)}>
                        <Trash2 className='size-3.5' />
                      </Button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {canEdit && (
        <div className='flex justify-end'>
          <Button size='sm' onClick={() => setEditing(null)}><Plus className='size-4' /> Địa chỉ mới</Button>
        </div>
      )}
      <CustomerAddressDialog
        open={editing !== undefined}
        onOpenChange={(o) => !o && setEditing(undefined)}
        customerId={customer.id}
        address={editing ?? undefined}
      />
      <ConfirmDialog
        destructive
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        isLoading={remove.isPending}
        title='Xoá địa chỉ này?'
        desc={deleting ? fullAddress(deleting) : ''}
        confirmText='Xoá'
        handleConfirm={doDelete}
      />
    </div>
  )
}
