import type { GoodsReceiptWithLines } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { formatMoney } from '@/lib/format-display'
import { MoneyInput } from '@/features/suppliers/components/amount-input'

/**
 * "Tiền trả NCC" dưới Tổng phiếu (KiotViet). Phiếu nháp: ô nhập (mặc định = tổng, chỉ thành tiền thật khi xác nhận).
 * Phiếu đã xác nhận (chỉ xem): Đã trả NCC / Còn nợ tính từ phiếu thanh toán.
 */
export function GoodsReceiptPayNowField({ total, value, onChange, readOnly, receipt }: {
  total: number
  value: number
  onChange: (v: number) => void
  readOnly?: boolean
  receipt?: GoodsReceiptWithLines
}) {
  const canSeeDebt = useCan('supplier_debt:view')
  if (readOnly && receipt) {
    // Đã trả / Còn nợ chỉ cho người có quyền xem công nợ NCC.
    if (receipt.status !== 'confirmed' || !canSeeDebt) return null
    return (
      <div className='flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm'>
        <span>Đã trả NCC: <strong className='tabular-nums'>{formatMoney(receipt.paidAmount)}</strong></span>
        <span>Còn nợ: <strong className='text-destructive tabular-nums'>{formatMoney(receipt.debtAmount)}</strong></span>
      </div>
    )
  }
  const over = value > total
  return (
    <div className='flex flex-col items-end gap-1 text-sm'>
      <label className='flex items-center gap-2'>
        <span>Tiền trả NCC</span>
        <MoneyInput className='h-8 w-40 text-end' aria-label='Tiền trả nhà cung cấp' placeholder='0' value={value || undefined}
          onChange={(v) => onChange(v ?? 0)} />
      </label>
      {over ? (
        <span className='text-amber-600 text-xs'>Lớn hơn tổng phiếu — khi xác nhận chỉ trả {formatMoney(total)}</span>
      ) : (
        <span className='text-muted-foreground'>Còn nợ NCC: <strong className='text-foreground tabular-nums'>{formatMoney(total - value)}</strong></span>
      )}
    </div>
  )
}
