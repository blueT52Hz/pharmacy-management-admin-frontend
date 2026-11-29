import { useState } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { EXPENSE_KIND_LABELS, type PurchaseExpenseType } from '@/api/contract'
import { useDeletePurchaseExpenseType, usePurchaseExpenseTypes, useTogglePurchaseExpenseType } from '@/api/hooks/use-purchase-expense-types'
import { useStoreSettings, useUpdateStoreSettings } from '@/api/hooks/use-store-settings'
import { useCan } from '@/hooks/use-can'
import { formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ContentSection } from '../components/content-section'
import { PurchaseExpenseTypeDialog } from './purchase-expense-type-dialog'

const valueText = (t: PurchaseExpenseType) => (t.valueType === 'pct' ? `${t.value}%` : formatMoney(t.value))

/** Thiết lập → Mua hàng (KiotViet): công tắc "Quản lý chi phí nhập hàng" + danh mục loại chi phí. */
export function SettingsPurchase() {
  const { settings, isLoading } = useStoreSettings()
  const update = useUpdateStoreSettings()
  const canEdit = useCan('product:update')
  const { data: types = [] } = usePurchaseExpenseTypes()
  const toggleActive = useTogglePurchaseExpenseType()
  const remove = useDeletePurchaseExpenseType()
  const [dialog, setDialog] = useState<{ row?: PurchaseExpenseType } | null>(null)

  const [toDelete, setToDelete] = useState<PurchaseExpenseType | null>(null)

  const run = async (p: Promise<unknown>, ok: string) => {
    try { await p; toast.success(ok) } catch (e) { toast.error(getApiError(e)?.message ?? 'Thao tác thất bại') }
  }

  return (
    <ContentSection wide title='Mua hàng' desc='Thiết lập nhập hàng, chi phí nhập hàng.'>
      <>
      <div className='space-y-4'>
        <div data-tour='settings-purchase-expense-toggle' className='flex items-start justify-between gap-6 rounded-lg border p-4'>
          <div className='space-y-1'>
            <label htmlFor='purchase-expense-enabled' className='text-sm font-medium'>Quản lý chi phí nhập hàng</label>
            <p className='text-muted-foreground text-sm'>Theo dõi các loại chi phí nhập hàng phát sinh như phí dịch vụ, phí lưu kho.</p>
          </div>
          <Switch id='purchase-expense-enabled' checked={settings.purchaseExpenseEnabled}
            disabled={isLoading || update.isPending || !canEdit}
            onCheckedChange={(v) => void run(update.mutateAsync({ purchaseExpenseEnabled: v }),
              v ? 'Đã bật quản lý chi phí nhập hàng' : 'Đã tắt quản lý chi phí nhập hàng')} />
        </div>

        {settings.purchaseExpenseEnabled && (
          <div className='min-w-0 space-y-2'>
            <div className='flex items-center justify-between'>
              <h3 className='text-sm font-semibold'>Chi phí nhập hàng</h3>
              {canEdit && <Button data-tour='settings-purchase-expense-add' size='sm' onClick={() => setDialog({})}><Plus className='size-4' /> Tạo chi phí nhập hàng</Button>}
            </div>
            <div data-tour='settings-purchase-expense-table' className='max-w-full overflow-x-auto rounded-md border'>
              <Table className='min-w-max'>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã chi phí</TableHead><TableHead>Tên chi phí</TableHead>
                    <TableHead className='text-end'>Giá trị</TableHead><TableHead>Hình thức</TableHead>
                    <TableHead>Tự động áp dụng</TableHead><TableHead>Trạng thái</TableHead><TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {types.length === 0 && (
                    <TableRow><TableCell colSpan={7} className='text-muted-foreground py-8 text-center'>Chưa có chi phí nhập hàng</TableCell></TableRow>
                  )}
                  {types.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className='font-medium'>{t.code}</TableCell>
                      <TableCell>{t.name}</TableCell>
                      <TableCell className='text-end tabular-nums'>{valueText(t)}</TableCell>
                      <TableCell>{EXPENSE_KIND_LABELS[t.kind]}</TableCell>
                      <TableCell>{t.autoApply ? 'Có' : 'Không'}</TableCell>
                      <TableCell>{t.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</TableCell>
                      <TableCell className='space-x-1 text-end whitespace-nowrap'>
                        {canEdit && (
                          <>
                            <Button variant='ghost' size='sm' onClick={() => setDialog({ row: t })}>Sửa</Button>
                            <Button variant='ghost' size='sm' onClick={() => void run(toggleActive.mutateAsync(t.id),
                              t.isActive ? `Đã ngừng ${t.name}` : `Đã kích hoạt ${t.name}`)}>
                              {t.isActive ? 'Ngừng' : 'Kích hoạt'}
                            </Button>
                            <Button variant='ghost' size='sm' className='text-destructive'
                              onClick={() => setToDelete(t)}>Xoá</Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
        {!canEdit && <p className='text-muted-foreground text-xs'>Bạn chỉ xem được thiết lập này.</p>}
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
      </>
    </ContentSection>
  )
}
