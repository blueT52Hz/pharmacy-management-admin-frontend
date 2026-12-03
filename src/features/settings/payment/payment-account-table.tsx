import { useState } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PAYMENT_PROVIDER_LABELS, type PaymentAccount } from '@/api/contract'
import { useDeletePaymentAccount, usePaymentAccounts, useSavePaymentAccount } from '@/api/hooks/use-payment-accounts'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PaymentAccountDialog } from './payment-account-dialog'

export function PaymentAccountTable({ editable }: { editable: boolean }) {
  const { data: accounts = [], isLoading, isError } = usePaymentAccounts(true)
  const save = useSavePaymentAccount()
  const remove = useDeletePaymentAccount()
  const [dialog, setDialog] = useState<{ row?: PaymentAccount } | null>(null)
  const [toDelete, setToDelete] = useState<PaymentAccount | null>(null)

  const run = async (p: Promise<unknown>, ok: string) => {
    try {
      await p
      toast.success(ok)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Thao tác thất bại')
    }
  }

  const emptyText = isLoading ? 'Đang tải...' : isError ? 'Không tải được danh sách tài khoản' : 'Chưa có tài khoản nhận tiền'

  return (
    <section className='min-w-0 space-y-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h4 className='font-medium'>Tài khoản nhận tiền</h4>
        {editable && (
          <Button type='button' size='sm' onClick={() => setDialog({})}>
            <Plus className='size-4' /> Thêm tài khoản
          </Button>
        )}
      </div>
      <div className='max-w-full overflow-x-auto rounded-md border'>
        <Table className='min-w-max'>
          <TableHeader>
            <TableRow>
              <TableHead>Ngân hàng</TableHead>
              <TableHead>Số tài khoản</TableHead>
              <TableHead>Chủ tài khoản</TableHead>
              <TableHead>Xác nhận qua</TableHead>
              <TableHead>Trạng thái</TableHead>
              {editable && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.length === 0 && (
              <TableRow>
                <TableCell colSpan={editable ? 6 : 5} className='py-8 text-center text-muted-foreground'>
                  {emptyText}
                </TableCell>
              </TableRow>
            )}
            {accounts.map((a) => (
              <TableRow key={a.id}>
                <TableCell className='font-medium'>
                  {a.bankName} {a.isDefault && <Badge variant='secondary'>Mặc định</Badge>}
                </TableCell>
                <TableCell className='tabular-nums'>{a.accountNumber}</TableCell>
                <TableCell>{a.accountHolder}</TableCell>
                <TableCell>{PAYMENT_PROVIDER_LABELS[a.provider]}</TableCell>
                <TableCell>{a.isActive ? 'Đang bật' : 'Đang tắt'}</TableCell>
                {editable && (
                  <TableCell className='space-x-1 text-end whitespace-nowrap'>
                    <Button type='button' variant='ghost' size='sm' onClick={() => setDialog({ row: a })}>
                      Sửa
                    </Button>
                    {!a.isDefault && a.isActive && (
                      <Button type='button' variant='ghost' size='sm' disabled={save.isPending}
                        onClick={() => void run(save.mutateAsync({ id: a.id, input: { isDefault: true } }), 'Đã đặt làm mặc định')}>
                        Đặt mặc định
                      </Button>
                    )}
                    <Button type='button' variant='ghost' size='sm' disabled={save.isPending}
                      onClick={() => void run(save.mutateAsync({ id: a.id, input: { isActive: !a.isActive } }),
                        a.isActive ? 'Đã tắt tài khoản' : 'Đã bật tài khoản')}>
                      {a.isActive ? 'Tắt' : 'Bật'}
                    </Button>
                    <Button type='button' variant='ghost' size='sm' className='text-destructive' onClick={() => setToDelete(a)}>
                      Xoá
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {dialog && (
        <PaymentAccountDialog key={dialog.row?.id ?? 'new'} row={dialog.row} onClose={() => setDialog(null)} />
      )}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        title='Xoá tài khoản nhận tiền?'
        desc={`Tài khoản ${toDelete?.bankName ?? ''} ${toDelete?.accountNumber ?? ''} sẽ bị xoá; webhook của tài khoản này ngừng nhận.`}
        confirmText='Xoá'
        destructive
        isLoading={remove.isPending}
        handleConfirm={() => {
          if (!toDelete) return
          void run(remove.mutateAsync(toDelete.id), 'Đã xoá tài khoản').finally(() => setToDelete(null))
        }}
      />
    </section>
  )
}
