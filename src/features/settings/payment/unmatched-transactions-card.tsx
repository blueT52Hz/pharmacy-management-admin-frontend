import { useState } from 'react'
import { toast } from 'sonner'
import { BANK_TRANSACTION_REASON_LABELS, type BankTransaction } from '@/api/contract'
import { useResolveBankTransaction, useUnmatchedBankTransactions } from '@/api/hooks/use-payment-accounts'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { formatVnDateTime } from '@/lib/vn-time'

const timeText = (iso: string) => formatVnDateTime(iso, { seconds: true })

/** Tiền đã về nhưng không tự khớp được đơn nào: người quản trị đối chiếu rồi đánh dấu đã xử lý. */
export function UnmatchedTransactionsCard({ editable }: { editable: boolean }) {
  const { data, isLoading, isError, refetch, isFetching } = useUnmatchedBankTransactions(true)
  const [target, setTarget] = useState<BankTransaction | null>(null)
  const rows = data?.hits ?? []
  const emptyText = isLoading ? 'Đang tải...' : isError ? 'Không tải được giao dịch' : 'Không có giao dịch chưa khớp'

  return (
    <section className='min-w-0 space-y-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h4 className='font-medium'>
          Giao dịch chưa khớp{data && data.total > 0 ? ` (${data.total})` : ''}
        </h4>
        <Button type='button' variant='outline' size='sm' disabled={isFetching} onClick={() => void refetch()}>
          Tải lại
        </Button>
      </div>
      <div className='max-w-full overflow-x-auto rounded-md border'>
        <Table className='min-w-max'>
          <TableHeader>
            <TableRow>
              <TableHead>Thời gian</TableHead>
              <TableHead>Tài khoản</TableHead>
              <TableHead className='text-end'>Số tiền</TableHead>
              <TableHead>Nội dung</TableHead>
              <TableHead>Lý do</TableHead>
              {editable && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={editable ? 6 : 5} className='py-6 text-center text-muted-foreground'>
                  {emptyText}
                </TableCell>
              </TableRow>
            )}
            {rows.map((t) => (
              <TableRow key={t.id}>
                <TableCell className='whitespace-nowrap'>{timeText(t.transactedAt)}</TableCell>
                <TableCell>{t.account.bankName} {t.account.accountNumber}</TableCell>
                <TableCell className='text-end tabular-nums'>{formatMoney(t.amount)}</TableCell>
                <TableCell className='max-w-64 whitespace-normal break-words'>{t.content}</TableCell>
                <TableCell className='max-w-56 whitespace-normal'>
                  {t.reason ? BANK_TRANSACTION_REASON_LABELS[t.reason] : '-'}
                  {t.order && <span className='block text-xs text-muted-foreground'>Đơn {t.order.code}</span>}
                  {t.reasonDetail && <span className='block text-xs text-muted-foreground'>{t.reasonDetail}</span>}
                </TableCell>
                {editable && (
                  <TableCell className='text-end'>
                    <Button type='button' variant='ghost' size='sm' onClick={() => setTarget(t)}>Đã xử lý</Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {target && <ResolveDialog key={target.id} txn={target} onClose={() => setTarget(null)} />}
    </section>
  )
}

function ResolveDialog({ txn, onClose }: { txn: BankTransaction; onClose: () => void }) {
  const resolve = useResolveBankTransaction()
  const [note, setNote] = useState('')
  const submit = async () => {
    try {
      await resolve.mutateAsync({ id: txn.id, note: note.trim() || undefined })
      toast.success('Đã đánh dấu xử lý')
      onClose()
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Thao tác thất bại')
    }
  }
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Đánh dấu đã xử lý</DialogTitle>
          <DialogDescription>
            {formatMoney(txn.amount)} - {txn.content}. Thao tác này không thu tiền cho đơn nào.
          </DialogDescription>
        </DialogHeader>
        <Textarea aria-label='Ghi chú xử lý' placeholder='Ghi chú (tuỳ chọn)' maxLength={500} value={note}
          onChange={(e) => setNote(e.target.value)} />
        <DialogFooter>
          <Button type='button' variant='outline' onClick={onClose}>Huỷ</Button>
          <Button type='button' disabled={resolve.isPending} onClick={() => void submit()}>Xác nhận</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
