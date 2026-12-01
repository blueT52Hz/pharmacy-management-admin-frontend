import { useState } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { EXPENSE_KIND_LABELS, type PurchaseExpenseType } from '@/api/contract'
import { useDeletePurchaseExpenseType, usePurchaseExpenseTypes, useTogglePurchaseExpenseType } from '@/api/hooks/use-purchase-expense-types'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PurchaseExpenseTypeDialog } from './purchase-expense-type-dialog'

const valueText = (t: PurchaseExpenseType) => (t.valueType === 'pct' ? `${t.value}%` : formatMoney(t.value))

/**
 * Danh mục loại chi phí nhập hàng. Mỗi thao tác lưu ngay qua hộp thoại riêng; `editable=false` thì chỉ xem.
 * Đặt ngoài form của trang để nút trong bảng không gửi form đó.
 */
export function PurchaseExpenseTypeTable({ editable }: { editable: boolean }) {
  const { data: types = [] } = usePurchaseExpenseTypes()
  const toggleActive = useTogglePurchaseExpenseType()
  const remove = useDeletePurchaseExpenseType()
  const [dialog, setDialog] = useState<{ row?: PurchaseExpenseType } | null>(null)
  const [toDelete, setToDelete] = useState<PurchaseExpenseType | null>(null)

  const run = async (p: Promise<unknown>, ok: string) => {
    try { await p; toast.success(ok) } catch (e) { toast.error(getApiError(e)?.message ?? 'Thao tác thất bại') }
  }

  return (
    <div className='col-span-full min-w-0 space-y-2'>
      {editable && (
        <div className='flex justify-end'>
          <Button type='button' data-tour='settings-purchase-expense-add' size='sm' onClick={() => setDialog({})}>
            <Plus className='size-4' /> Tạo chi phí nhập hàng
          </Button>
        </div>
      )}
      <div data-tour='settings-purchase-expense-table' className='max-w-full overflow-x-auto rounded-md border'>
        <Table className='min-w-max'>
          <TableHeader>
            <TableRow>
              <TableHead>Mã chi phí</TableHead><TableHead>Tên chi phí</TableHead>
              <TableHead className='text-end'>Giá trị</TableHead><TableHead>Hình thức</TableHead>
              <TableHead>Tự động áp dụng</TableHead><TableHead>Trạng thái</TableHead>
              {editable && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {types.length === 0 && (
              <TableRow>
                <TableCell colSpan={editable ? 7 : 6} className='py-8 text-center text-muted-foreground'>
                  Chưa có chi phí nhập hàng
                </TableCell>
              </TableRow>
            )}
            {types.map((t) => (
              <TableRow key={t.id}>
                <TableCell className='font-medium'>{t.code}</TableCell>
                <TableCell>{t.name}</TableCell>
                <TableCell className='text-end tabular-nums'>{valueText(t)}</TableCell>
                <TableCell>{EXPENSE_KIND_LABELS[t.kind]}</TableCell>
                <TableCell>{t.autoApply ? 'Có' : 'Không'}</TableCell>
                <TableCell>{t.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</TableCell>
                {editable && (
                  <TableCell className='space-x-1 text-end whitespace-nowrap'>
                    <Button type='button' variant='ghost' size='sm' onClick={() => setDialog({ row: t })}>Sửa</Button>
                    <Button type='button' variant='ghost' size='sm' onClick={() => void run(toggleActive.mutateAsync(t.id),
                      t.isActive ? `Đã ngừng ${t.name}` : `Đã kích hoạt ${t.name}`)}>
                      {t.isActive ? 'Ngừng' : 'Kích hoạt'}
                    </Button>
                    <Button type='button' variant='ghost' size='sm' className='text-destructive'
                      onClick={() => setToDelete(t)}>Xoá</Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {dialog && (
        <PurchaseExpenseTypeDialog key={dialog.row?.id ?? 'new'} open onOpenChange={(v) => !v && setDialog(null)} row={dialog.row} />
      )}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        title='Xoá chi phí nhập hàng?'
        desc={`Chi phí "${toDelete?.name ?? ''}" sẽ bị xoá khỏi danh mục.`}
        confirmText='Xoá'
        destructive
        isLoading={remove.isPending}
        handleConfirm={() => {
          const t = toDelete
          if (!t) return
          void run(remove.mutateAsync(t.id), `Đã xoá ${t.name}`).finally(() => setToDelete(null))
        }}
      />
    </div>
  )
}
