import { useMemo, useState, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { INPUT_LIMITS, type DrugConversionInput, type Unit } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { validateConversions } from '@/lib/unit-conversion'
import { useCan } from '@/hooks/use-can'
import { UnitMutateDialog } from '@/features/units/components/unit-mutate-dialog'
import { MoneyInput } from '@/components/amount-input'
import { NumberInput } from '@/components/number-input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  BASE_UNIT_LABEL_ID, CREATE_UNIT_LABEL, CREATE_UNIT_VALUE, changedSavedUnits, describeConversion, suggestedSellPrice,
} from './drug-unit-conversion-utils'

interface Props {
  value: DrugConversionInput[]
  onChange: (rows: DrugConversionInput[]) => void
  baseUnitId: string
  units: Unit[]
  disabled?: boolean
  /** Ô chọn đơn vị nhỏ nhất (gắn với form để hiện lỗi) — đặt ở cột đầu dòng đơn vị gốc. */
  baseUnitSelect: ReactNode
  /** Hệ số đã lưu theo đơn vị (đang sửa hàng). Đổi hệ số đơn vị đã có lịch sử kho / bán bị BE chặn (D4). */
  savedFactors?: Record<string, number>
}

/** BE 20/11 (K7): giới hạn ô nhập — vượt trả 400. */
const MAX_CONVERSION_FACTOR = INPUT_LIMITS.factor

const emptyRow = (): DrugConversionInput => ({
  unitId: '',
  // 0 = chưa nhập: không tính trùng, zod (factor > 0) chặn lưu.
  factor: 0,
  allowLooseSale: true,
  sellPrice: 0,
})

/** Cột: Đơn vị | Quy đổi | Giá bán | Mã vạch | Bán trực tiếp | xoá. `items-start`: lỗi dưới 1 ô không kéo lệch ô khác. */
const ROW = 'grid grid-cols-[minmax(9rem,1.2fr)_11rem_9rem_minmax(8rem,1fr)_5.5rem_2rem] items-start gap-x-3'
/** Tiêu đề nhóm dòng (đơn vị nhỏ nhất / đơn vị lớn hơn). */
const GROUP_TITLE = 'text-xs font-medium'

/**
 * Bảng đơn vị: dòng đơn vị nhỏ nhất (tính tồn kho) ở trên — nhập giá bán ngay tại đây, đồng bộ với thẻ
 * "Giá vốn, giá bán" (cùng state conversions); bên dưới các đơn vị lớn hơn dạng "1 hộp gồm 100 viên".
 * Lỗi tính lại mỗi lần đổi → thấy ngay lúc gõ, không đợi server trả 400.
 */
export function DrugUnitConversionEditor({ value, onChange, baseUnitId, units, disabled, baseUnitSelect, savedFactors }: Props) {
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? ''
  const baseName = unitName(baseUnitId).toLowerCase()
  // Dòng trống hệ số: gán hệ số âm riêng để không tính trùng, vẫn tính vào các luật khác (vd. bán ở ít nhất 1 đơn vị).
  const errors = useMemo(
    () => (baseUnitId ? validateConversions(baseUnitId, value.map((r, i) => (r.factor > 0 ? r : { ...r, factor: -(i + 1) }))) : []),
    [baseUnitId, value]
  )
  const canCreateUnit = useCan('unit:create')
  // Dòng đang tạo đơn vị mới từ ô chọn (index trong `value`); đơn vị mới được chọn vào đúng dòng này.
  const [creatingIndex, setCreatingIndex] = useState<number | null>(null)
  const usedUnitIds = new Set(value.map((r) => r.unitId).filter(Boolean))
  const availableUnits = units.filter((u) => !usedUnitIds.has(u.id))

  const patch = (index: number, next: Partial<DrugConversionInput>) =>
    onChange(value.map((r, i) => (i === index ? { ...r, ...next } : r)))
  const remove = (index: number) => onChange(value.filter((_, i) => i !== index))

  const baseIndex = value.findIndex((r) => r.unitId === baseUnitId && baseUnitId)
  const base = baseIndex >= 0 ? value[baseIndex] : undefined
  // Giữ thứ tự thêm (dòng mới ở cuối, không nhảy khi gõ hệ số); index gốc để patch/remove đúng dòng.
  const others = value
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => index !== baseIndex)
  const named = others
    .filter(({ row }) => row.unitId && row.factor > 0)
    .map(({ row }) => ({ name: unitName(row.unitId).toLowerCase(), factor: row.factor }))

  return (
    <div className='space-y-2'>
      <div className={`${ROW} text-muted-foreground text-xs font-medium`}>
        <span className='px-3'>Đơn vị</span>
        <span className='px-3'>Quy đổi</span>
        <span className='pe-3 text-end'>Giá bán</span>
        <span className='px-3'>Mã vạch theo đơn vị</span>
        <span className='text-center'>Bán trực tiếp</span>
        <span className='sr-only'>Xoá</span>
      </div>

      <p id={BASE_UNIT_LABEL_ID} className={GROUP_TITLE}>
        Đơn vị nhỏ nhất <span className='text-muted-foreground font-normal'>(dùng để tính tồn kho)</span>
      </p>
      <div className={ROW}>
        {baseUnitSelect}
        <p className='text-muted-foreground flex min-h-8 items-center px-3 text-xs'>
          {baseName ? `Tồn kho tính theo ${baseName}` : 'Chọn đơn vị trước'}
        </p>
        {/* Cùng giá với ô "Giá bán" ở thẻ "Giá vốn, giá bán" — sửa chỗ nào cũng đổi cả hai. */}
        <MoneyInput
          aria-label='Giá bán đơn vị nhỏ nhất'
          className='text-end'
          emptyValue={0}
          value={base?.sellPrice}
          disabled={disabled || !base}
          onChange={(v) => patch(baseIndex, { sellPrice: v ?? 0 })}
        />
        <Input
          aria-label='Mã vạch đơn vị nhỏ nhất'
          placeholder='Tự động'
          value={base?.barcode ?? ''}
          disabled={disabled || !base}
          onChange={(e) => patch(baseIndex, { barcode: e.target.value || undefined })}
        />
        <div className='flex h-8 items-center justify-center'>
          <Checkbox
            aria-label='Bán trực tiếp đơn vị nhỏ nhất'
            className='rounded-[3px]'
            checked={base?.allowLooseSale ?? true}
            disabled={disabled || !base}
            onCheckedChange={(v) => patch(baseIndex, { allowLooseSale: !!v })}
          />
        </div>
        <span />
      </div>

      {others.length > 0 && (
        <div className='space-y-0.5 pt-1'>
          <p className={GROUP_TITLE}>
            Đơn vị lớn hơn <span className='text-muted-foreground font-normal'>(vỉ, hộp... gồm nhiều {baseName || 'đơn vị nhỏ nhất'})</span>
          </p>
          {canCreateUnit && (
            <p className='text-muted-foreground text-xs'>
              Cùng một thuốc có nhiều loại hộp? Tạo đơn vị riêng như “Hộp 5 vỉ”, “Hộp 10 vỉ”.
            </p>
          )}
        </div>
      )}
      {others.map(({ row, index }, i) => {
        const name = unitName(row.unitId).toLowerCase()
        // Chưa chọn đơn vị → gọi theo thứ tự dòng để các ô không trùng nhãn.
        const label = name || `đơn vị lớn thứ ${i + 1}`
        const suggested = suggestedSellPrice(row.factor, base?.sellPrice)
        return (
          <div key={index} className={ROW}>
            <div className='flex items-center gap-1.5'>
              <span className='text-muted-foreground w-3 shrink-0 text-center text-sm'>1</span>
              <Select
                value={row.unitId}
                disabled={disabled}
                onValueChange={(unitId) => (unitId === CREATE_UNIT_VALUE ? setCreatingIndex(index) : patch(index, { unitId }))}
              >
                <SelectTrigger className='min-w-0 flex-1' aria-label={`Tên đơn vị lớn thứ ${i + 1}`}>
                  <SelectValue placeholder='Chọn đơn vị' />
                </SelectTrigger>
                <SelectContent>
                  {/* Giữ đơn vị của chính dòng này, ẩn đơn vị dòng khác đã dùng → chặn trùng tại nguồn. */}
                  {[...availableUnits, ...units.filter((u) => u.id === row.unitId)].map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                  {canCreateUnit && <SelectItem value={CREATE_UNIT_VALUE}>{CREATE_UNIT_LABEL}</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-1'>
              <div className='flex h-8 items-center gap-1.5'>
                <span className='text-muted-foreground shrink-0 text-xs'>gồm</span>
                {/* Dòng mới để trống (0) + gợi ý "VD: 10" — gõ thẳng hệ số. */}
                <NumberInput
                  inputMode='numeric'
                  emptyValue={0}
                  placeholder='VD: 10'
                  min={1}
                  max={MAX_CONVERSION_FACTOR}
                  aria-label={`Số ${baseName || 'đơn vị nhỏ nhất'} trong 1 ${label}`}
                  className='min-w-0 flex-1 text-end'
                  value={row.factor}
                  disabled={disabled}
                  onValueChange={(factor) => patch(index, { factor })}
                />
                <span className='text-muted-foreground w-12 shrink-0 truncate text-xs' title={baseName}>
                  {baseName}
                </span>
              </div>
              {/* Đọc thành câu: 1 hộp gồm 100 viên (= 10 vỉ). */}
              {name && baseName && row.factor > 1 && (
                <p className='text-muted-foreground text-xs'>{describeConversion(name, row.factor, baseName, named)}</p>
              )}
            </div>
            <div className='space-y-1'>
              <MoneyInput
                aria-label={`Giá bán ${label}`}
                className='text-end'
                emptyValue={0}
                value={row.sellPrice}
                disabled={disabled}
                onChange={(v) => patch(index, { sellPrice: v ?? 0 })}
              />
              {/* Chỉ gợi ý, không tự ghi đè giá đã nhập (bán theo hộp thường rẻ hơn lẻ). */}
              {suggested > 0 && suggested !== row.sellPrice && (
                <button
                  type='button'
                  disabled={disabled}
                  className='text-muted-foreground hover:text-foreground block w-full text-end text-xs underline-offset-2 hover:underline disabled:pointer-events-none'
                  title={`${row.factor} × ${formatMoney(base?.sellPrice ?? 0)} - bấm để dùng giá này`}
                  onClick={() => patch(index, { sellPrice: suggested })}
                >
                  Gợi ý {formatMoney(suggested)}
                </button>
              )}
            </div>
            <Input
              aria-label={`Mã vạch ${label}`}
              placeholder='Tự động'
              value={row.barcode ?? ''}
              disabled={disabled}
              onChange={(e) => patch(index, { barcode: e.target.value || undefined })}
            />
            <div className='flex h-8 items-center justify-center'>
              <Checkbox
                aria-label={`Bán trực tiếp ${label}`}
                className='rounded-[3px]'
                checked={row.allowLooseSale}
                disabled={disabled}
                onCheckedChange={(v) => patch(index, { allowLooseSale: !!v })}
              />
            </div>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='size-8'
              disabled={disabled}
              onClick={() => remove(index)}
              aria-label='Xoá đơn vị'
            >
              <Trash2 className='size-4' />
            </Button>
          </div>
        )
      })}

      <Button
        type='button'
        variant='link'
        size='sm'
        className='h-auto px-0'
        disabled={disabled || !baseUnitId || availableUnits.length === 0}
        onClick={() => onChange([...value, emptyRow()])}
      >
        <Plus className='size-4' /> Thêm đơn vị lớn hơn
      </Button>

      {creatingIndex !== null && (
        <UnitMutateDialog
          open
          onOpenChange={(o) => !o && setCreatingIndex(null)}
          onCreated={(u) => patch(creatingIndex, { unitId: u.id })}
        />
      )}

      {changedSavedUnits(value, savedFactors).map((r) => (
        <p key={r.unitId} className='text-amber-700 dark:text-amber-400 text-sm'>
          {unitName(r.unitId)} đã lưu với quy cách 1 {unitName(r.unitId).toLowerCase()} gồm {savedFactors![r.unitId]} {baseName}. Hàng đã có tồn kho, lịch
          sử nhập, bảng giá hoặc đã bán thì không đổi được quy cách - muốn đổi, hãy thêm đơn vị mới (vd. "
          {unitName(r.unitId)} {r.factor}") thay vì sửa.
        </p>
      ))}

      {errors.length > 0 && (
        <ul className='text-destructive space-y-1 text-sm'>
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
    </div>
  )
}
