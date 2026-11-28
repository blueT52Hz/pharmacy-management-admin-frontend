import type { DrugConversionInput } from '@/api/contract'
import { isBeMissing } from '@/api/contract/be-missing-fields'
import { BE_MISSING_TITLE } from '@/components/be-missing'
import { formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/amount-input'
import { cardGrid } from './drug-form-inputs'
import { DrugFormSectionCard } from './drug-form-section-card'

/**
 * Thẻ "Giá vốn, giá bán" như KiotViet.
 * - Giá bán = giá của đơn vị cơ bản trong bộ quy đổi; chỉ sửa ở đây (bảng đơn vị hiện lại, chỉ xem).
 * - Giá vốn: chỉ xem — tính bình quân từ phiếu nhập, không sửa tay.
 */
export function DrugFormPriceCard({ baseUnitId, conversions, onConversionsChange, avgCost, disabled }: {
  baseUnitId: string
  conversions: DrugConversionInput[]
  onConversionsChange: (rows: DrugConversionInput[]) => void
  /** Giá vốn hiện tại (khi sửa); tạo mới thì undefined. */
  avgCost?: number
  disabled?: boolean
}) {
  // Chế độ BE: giá vốn là số minh hoạ (BE chưa có) → chữ đỏ gạch ngang như các chỗ khác.
  const costMissing = isBeMissing('avgCost')
  const base = conversions.find((c) => c.unitId === baseUnitId && baseUnitId)
  const setPrice = (sellPrice: number) =>
    onConversionsChange(conversions.map((c) => (c.unitId === baseUnitId ? { ...c, sellPrice } : c)))

  return (
    <DrugFormSectionCard title='Giá vốn, giá bán'>
      <div className={cardGrid}>
        <div className='space-y-1'>
          <Label className='text-xs font-normal'>Giá vốn</Label>
          <Input
            readOnly
            tabIndex={-1}
            title={costMissing ? BE_MISSING_TITLE : undefined}
            className={cn('bg-muted text-end', costMissing && 'text-destructive line-through')}
            value={avgCost === undefined ? '' : formatMoney(avgCost)}
            placeholder='Tự tính khi nhập hàng'
          />
        </div>
        <div className='space-y-1'>
          {/* KiotViet có link "Thiết lập giá" ở đây — màn Thiết lập giá của app chưa làm nên chưa gắn. */}
          <Label htmlFor='drug-sale-price' className='text-xs font-normal'>Giá bán</Label>
          {/* Nơi duy nhất sửa giá bán đơn vị cơ bản (bảng đơn vị chỉ hiện lại). */}
          <MoneyInput
            id='drug-sale-price'
            aria-label='Giá bán'
            className='text-end'
            disabled={disabled || !base}
            placeholder='0'
            value={base?.sellPrice}
            onChange={(v) => setPrice(v ?? 0)}
          />
          {!base && (
            <p className='text-muted-foreground text-xs'>Chọn đơn vị cơ bản ở thẻ "Thiết lập đơn vị tính" trước</p>
          )}
        </div>
      </div>
    </DrugFormSectionCard>
  )
}
