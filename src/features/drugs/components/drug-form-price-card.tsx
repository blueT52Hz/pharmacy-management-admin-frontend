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
import { focusBaseUnitSelect } from './drug-unit-conversion-utils'

/**
 * Thẻ "Giá vốn, giá bán" như KiotViet.
 * - Giá bán = giá của đơn vị nhỏ nhất trong bộ quy đổi; sửa được ở đây hoặc ngay dòng đơn vị nhỏ nhất
 *   của thẻ "Thiết lập đơn vị tính" (cùng state conversions → hai ô luôn khớp).
 * - Chưa chọn đơn vị: ô khoá + nút cuộn tới ô chọn đơn vị nhỏ nhất.
 * - Giá vốn: chỉ xem — tính bình quân từ phiếu nhập, không sửa tay.
 */
export function DrugFormPriceCard({ baseUnitId, baseUnitName, conversions, onConversionsChange, avgCost, disabled }: {
  baseUnitId: string
  /** Tên đơn vị nhỏ nhất (vd. "Viên") — hiện cạnh nhãn "Giá bán". */
  baseUnitName?: string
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
          <Label htmlFor='drug-sale-price' className='text-xs font-normal'>
            Giá bán{base && baseUnitName ? ` / ${baseUnitName.toLowerCase()}` : ''}
          </Label>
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
            <p className='text-muted-foreground text-xs'>
              Cần chọn đơn vị nhỏ nhất (vd. viên) trước.{' '}
              <button
                type='button'
                className='text-primary font-medium underline-offset-2 hover:underline'
                onClick={focusBaseUnitSelect}
              >
                Chọn đơn vị
              </button>
            </p>
          )}
        </div>
      </div>
    </DrugFormSectionCard>
  )
}
