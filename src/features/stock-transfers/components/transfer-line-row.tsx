import { Sparkles, Trash2 } from 'lucide-react'
import type { DrugWithUnits } from '@/api/contract'
import { useDocStockRows } from '@/api/hooks/use-doc-stock-rows'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { ExpiryBadge } from '@/components/expiry-badge'
import { DocQtyInput } from '@/components/stock-doc/doc-qty-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DrugCombobox } from '@/features/goods-receipts/components/goods-receipt-drug-combobox'
import { transferableLots, type LineDraft } from './transfer-line-rules'

type Props = {
  line: LineDraft
  fromBranchId: string
  drugs: DrugWithUnits[]
  /** Tổng số lượng các dòng KHÁC đang lấy cùng lô này. */
  usedByOthers: (lotId: string) => number
  onPatch: (next: Partial<LineDraft>) => void
  onRemove: () => void
  canRemove: boolean
  /** Đã bấm Lưu ít nhất một lần → hiện cả lỗi thiếu dữ liệu. */
  showMissing: boolean
  missingIssue: string | null
  disabled?: boolean
}

/** Một dòng phiếu: thuốc → lô cụ thể (còn tồn, còn hạn) → số lượng. */
export function TransferLineRow({
  line,
  fromBranchId,
  drugs,
  usedByOthers,
  onPatch,
  onRemove,
  canRemove,
  showMissing,
  missingIssue,
  disabled,
}: Props) {
  // Chỉ tải tồn của thuốc đã chọn tại chi nhánh GỬI. BE: lô thật khả dụng, bỏ lô khoá/thu hồi.
  const { data: stockRows, isLoading } = useDocStockRows({
    branchId: line.drugId ? fromBranchId : null,
    domain: 'stock-transfer',
    basis: 'available',
    includeBlocked: false,
    drugId: line.drugId || undefined,
  })
  const lots = transferableLots(stockRows ?? [])
  const selected = lots.find((r) => r.lot.id === line.lotId)
  const baseUnit = (stockRows ?? [])[0]?.baseUnitName.toLowerCase() ?? ''

  // Tồn còn lại cho dòng này = tồn lô trừ phần các dòng khác đã lấy.
  const available = selected ? selected.qtyOnHand - usedByOthers(selected.lot.id) : 0

  let issue: string | null = null
  if (!disabled) {
    if (line.lotId && stockRows && !selected) {
      issue = 'Lô này không còn khả dụng (hết hạn hoặc hết tồn), hãy chọn lô khác'
    } else if (selected && line.qtyInBase > available) {
      issue = `Vượt tồn: tồn chỉ còn ${available.toLocaleString('vi-VN')} ${baseUnit}`
    } else if (showMissing) {
      issue = missingIssue
    }
  }

  const suggestFefo = () => {
    if (lots[0]) onPatch({ lotId: lots[0].lot.id })
  }

  return (
    <div className='space-y-2 rounded-md border p-3'>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='min-w-0 space-y-1.5'>
          <Label>Thuốc</Label>
          <DrugCombobox
            drugs={drugs}
            value={line.drugId}
            disabled={disabled}
            // Đổi thuốc thì lô cũ không còn thuộc thuốc mới.
            onChange={(drugId) => onPatch({ drugId, lotId: '' })}
          />
        </div>
        <div className='min-w-0 space-y-1.5'>
          <Label>Lô</Label>
          <Select
            value={line.lotId}
            disabled={disabled || !line.drugId || isLoading}
            onValueChange={(lotId) => onPatch({ lotId })}
          >
            <SelectTrigger className='w-full'>
              <SelectValue
                placeholder={
                  !line.drugId
                    ? 'Chọn hàng trước'
                    : lots.length === 0 && !isLoading
                      ? 'Không có lô nào còn tồn và còn hạn'
                      : 'Chọn lô'
                }
              />
            </SelectTrigger>
            <SelectContent>
              {lots.map((r) => (
                <SelectItem key={r.lot.id} value={r.lot.id}>
                  <span>
                    {formatLotNumber(r.lot.lotNumber)}
                    {/* Lô mặc định (không theo lô): bỏ "HSD —". */}
                    {!isNoExpiry(r.lot.expDate) && ` · HSD ${formatIsoDate(r.lot.expDate)}`} · tồn{' '}
                    {r.qtyOnHand.toLocaleString('vi-VN')}
                  </span>
                  <ExpiryBadge expDate={r.lot.expDate} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className='flex flex-wrap items-end gap-3'>
        <div className='space-y-1.5'>
          <Label>Số lượng{baseUnit ? ` (${baseUnit})` : ''}</Label>
          <DocQtyInput
            inputKey={`transfer-${line.lotId || line.drugId || 'new'}`}
            ariaLabel='Số lượng'
            placeholder='SL'
            emptyHint={false}
            className='ms-0'
            value={line.qtyInBase ? String(line.qtyInBase) : ''}
            invalid={!!issue}
            onChange={(v) => onPatch({ qtyInBase: Number(v) })}
          />
        </div>
        {!disabled && (
          <>
            <Button
              type='button'
              variant='outline'
              disabled={lots.length === 0}
              onClick={suggestFefo}
              title='Điền lô cận hạn nhất của thuốc này'
            >
              <Sparkles className='size-4' /> Gợi ý theo FEFO
            </Button>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='ms-auto'
              aria-label='Xoá dòng'
              disabled={!canRemove}
              onClick={onRemove}
            >
              <Trash2 className='size-4' />
            </Button>
          </>
        )}
      </div>
      {issue && <p className='text-destructive text-sm'>{issue}</p>}
    </div>
  )
}
