import { Plus, Trash2 } from 'lucide-react'
import type { DrugWithUnits, Unit } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DrugCombobox } from './goods-receipt-drug-combobox'
import { GoodsReceiptLotFields } from './goods-receipt-lot-fields'
import {
  dateIssue,
  emptyLine,
  requiredIssue,
  type LineDraft,
} from './goods-receipt-line-rules'

type Props = {
  value: LineDraft[]
  onChange: (lines: LineDraft[]) => void
  drugs: DrugWithUnits[]
  units: Unit[]
  /** Đã bấm Lưu ít nhất một lần → hiện cả lỗi thiếu dữ liệu. */
  showAllErrors?: boolean
  disabled?: boolean
}

export function GoodsReceiptLineEditor({
  value,
  onChange,
  drugs,
  units,
  showAllErrors,
  disabled,
}: Props) {
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? ''

  const patch = (index: number, next: Partial<LineDraft>) =>
    onChange(value.map((l, i) => (i === index ? { ...l, ...next } : l)))

  // Đổi hàng thì đơn vị cũ có thể không thuộc hàng mới → về đơn vị gốc.
  // Hàng không theo lô: xoá luôn số lô/NSX/HSD đã gõ dở.
  const changeDrug = (index: number, drugId: string) => {
    const drug = drugs.find((d) => d.id === drugId)
    const clearLot = drug?.trackLots === false
    patch(index, {
      drugId,
      unitId: drug?.baseUnitId ?? '',
      ...(clearLot ? { lotNumber: '', mfgDate: '', expDate: '' } : {}),
    })
  }

  const total = value.reduce((sum, l) => sum + l.qty * l.unitCost, 0)

  return (
    <div className='space-y-3'>
      {value.map((line, index) => {
        const drug = drugs.find((d) => d.id === line.drugId)
        const conv = drug?.conversions.find((c) => c.unitId === line.unitId)
        const baseName = drug ? unitName(drug.baseUnitId).toLowerCase() : ''
        // Cùng công thức với server (computeLine) để số hiện ra = số vào kho.
        const qtyInBase = conv ? Math.round(line.qty * conv.factor) : null
        const trackLots = drug?.trackLots ?? true
        // Chế độ xem: phiếu cũ có thể đã quá hạn từ lâu, không báo lỗi nhập liệu.
        const issue = disabled
          ? null
          : ((trackLots ? dateIssue(line) : null) ??
            (showAllErrors ? requiredIssue(line, trackLots) : null))

        return (
          <div key={index} className='space-y-2 rounded-md border p-3'>
            <div className='flex flex-wrap items-end gap-3'>
              <div className='min-w-56 flex-[2]'>
                <Label>Hàng hóa</Label>
                <DrugCombobox
                  drugs={drugs}
                  value={line.drugId}
                  disabled={disabled}
                  onChange={(id) => changeDrug(index, id)}
                />
              </div>
              <div className='w-32'>
                <Label>Đơn vị</Label>
                {/* key theo hàng: Radix bắn onValueChange('') nếu value đổi cùng lúc danh sách đơn vị mới xuất hiện → remount để giữ đơn vị gốc. */}
                <Select
                  key={line.drugId}
                  value={line.unitId}
                  disabled={disabled || !drug}
                  onValueChange={(unitId) => patch(index, { unitId })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder='Đơn vị' />
                  </SelectTrigger>
                  <SelectContent>
                    {(drug?.conversions ?? []).map((c) => (
                      <SelectItem key={c.unitId} value={c.unitId}>
                        {unitName(c.unitId)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className='w-24'>
                <Label>Số lượng</Label>
                <Input
                  type='number'
                  min={0}
                  step='any'
                  value={line.qty}
                  disabled={disabled}
                  onChange={(e) => patch(index, { qty: Number(e.target.value) })}
                />
              </div>
              <div className='w-32'>
                <Label>Giá nhập</Label>
                <Input
                  type='number'
                  min={0}
                  value={line.unitCost}
                  disabled={disabled}
                  onChange={(e) =>
                    patch(index, { unitCost: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className='flex flex-wrap items-end gap-3'>
              {trackLots && (
                <GoodsReceiptLotFields
                  line={line}
                  disabled={disabled}
                  onPatch={(next) => patch(index, next)}
                />
              )}
              {!trackLots && (
                <p className='text-muted-foreground text-sm'>
                  Hàng không quản lý theo lô
                </p>
              )}
              <div className='min-w-28 flex-1'>
                <Label>Thành tiền</Label>
                {/* Chỉ đọc: nếu cho sửa tay, tổng phiếu sẽ không khớp từng dòng. */}
                <div className='flex h-9 items-center text-sm font-medium'>
                  {formatMoney(line.qty * line.unitCost)}
                </div>
              </div>
              {!disabled && (
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  aria-label='Xoá dòng'
                  disabled={value.length <= 1}
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                >
                  <Trash2 className='size-4' />
                </Button>
              )}
            </div>

            {qtyInBase !== null && (
              <p className='text-muted-foreground text-xs'>
                {line.qty} {unitName(line.unitId).toLowerCase()} ={' '}
                {qtyInBase.toLocaleString('vi-VN')} {baseName}
              </p>
            )}
            {issue && <p className='text-destructive text-sm'>{issue}</p>}
          </div>
        )
      })}

      <div className='flex items-center justify-between'>
        {!disabled ? (
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => onChange([...value, emptyLine()])}
          >
            <Plus className='size-4' /> Thêm dòng
          </Button>
        ) : (
          <span />
        )}
        <div className='text-sm'>
          Tổng phiếu: <strong className='text-base'>{formatMoney(total)}</strong>
        </div>
      </div>
    </div>
  )
}
