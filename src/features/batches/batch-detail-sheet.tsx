import type { BeStockBatchView } from '@/api/adapters/be-stock-adapter'
import { formatDateTime, formatIsoDate, formatMoney } from '@/lib/format-display'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ExpiryCell } from './expiry-cell'

const qty = (n: number) => n.toLocaleString('vi-VN')

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='grid grid-cols-[8rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='break-words'>{children}</span>
    </div>
  )
}

/** Thông tin một lô + sổ kho của riêng lô đó (`GET /stock/movements?batchId=`, cursor "Xem thêm"). */
export function BatchDetailSheet({ batch, onClose }: { batch: BeStockBatchView | null; onClose: () => void }) {
  return (
    <Sheet open={!!batch} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-3xl'>
        {batch && (
          <>
            <SheetHeader>
              <SheetTitle>Lô {batch.batchNumber}</SheetTitle>
              <SheetDescription>
                {batch.product.code} · {batch.product.name} · {batch.branch.name}
              </SheetDescription>
            </SheetHeader>
            <div className='space-y-2 px-4'>
              <Field label='Trạng thái'>
                <BatchStatusBadge
                  status={batch.status}
                  reason={batch.blockedReason}
                  blockedAt={batch.blockedAt}
                  blockedByName={batch.blockedByUser?.fullName}
                />
              </Field>
              {batch.blockedReason && (
                <Field label='Lý do khoá'>
                  {batch.blockedReason}
                  {batch.blockedByUser && ` · ${batch.blockedByUser.fullName}`}
                  {batch.blockedAt && ` · ${formatDateTime(batch.blockedAt)}`}
                </Field>
              )}
              <Field label='Ngày sản xuất'>{batch.manufacturingDate ? formatIsoDate(batch.manufacturingDate) : '—'}</Field>
              <Field label='Hạn dùng'>
                <ExpiryCell date={batch.expiryDate} />
              </Field>
              <Field label='Tồn'>
                {qty(batch.quantityOnHand)} {batch.product.baseUnit.name}
                {batch.reservedQuantity > 0 && ` (đang giữ ${qty(batch.reservedQuantity)})`} · khả dụng{' '}
                {qty(batch.availableQuantity)}
              </Field>
              {/* null: người xem không có quyền xem giá nhập (K8) → ẩn hai dòng tiền. */}
              {batch.importPrice !== null && (
                <>
                  <Field label='Giá nhập'>{formatMoney(batch.importPrice)} / {batch.product.baseUnit.name}</Field>
                  <Field label='Giá trị tồn'>{formatMoney(batch.quantityOnHand * batch.importPrice)}</Field>
                </>
              )}
              <Field label='Nhà cung cấp'>{batch.supplier?.name ?? '—'}</Field>
              <Field label='Bán được'>{batch.isSellable ? 'Có' : 'Không (đang khoá hoặc đã hết hạn)'}</Field>
            </div>
            <div className='space-y-2 px-4 pb-6'>
              <h4 className='pt-2 text-sm font-medium'>Sổ kho của lô</h4>
              {/* key: đổi lô thì reset danh sách cursor. */}
              <StockMovementsList key={batch.id} batchId={batch.id} branchId={batch.branch.id} hideProduct hideLot />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
