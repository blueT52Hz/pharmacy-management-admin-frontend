import type { DrugConversionInput } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cardGrid } from './drug-form-inputs'
import { DrugFormSectionCard } from './drug-form-section-card'

/**
 * Thẻ "Giá vốn, giá bán" như KiotViet.
 * - Giá bán = giá của đơn vị gốc trong bộ quy đổi (cùng ô với dòng đơn vị gốc ở thẻ Đơn vị tính).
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
            className='bg-muted text-end'
            value={avgCost === undefined ? '' : formatMoney(avgCost)}
            placeholder='Tự tính khi nhập hàng'
          />
        </div>
        <div className='space-y-1'>
          {/* KiotViet có link "Thiết lập giá" ở đây — màn Thiết lập giá của app chưa làm nên chưa gắn. */}
          <Label htmlFor='base-sell-price' className='text-xs font-normal'>Giá bán</Label>
          <Input
            id='base-sell-price'
            type='number'
            min={0}
            className='text-end'
            disabled={disabled || !base}
            placeholder={base ? undefined : 'Chọn đơn vị cơ bản trước'}
            value={base?.sellPrice ?? ''}
            onChange={(e) => setPrice(Number(e.target.value))}
          />
        </div>
      </div>
    </DrugFormSectionCard>
  )
}
