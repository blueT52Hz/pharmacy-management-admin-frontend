import { useMemo, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { INPUT_LIMITS, type DrugConversionInput, type Unit } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { validateConversions } from '@/lib/unit-conversion'
import { MoneyInput } from '@/components/amount-input'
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

interface Props {
  value: DrugConversionInput[]
  onChange: (rows: DrugConversionInput[]) => void
  baseUnitId: string
  units: Unit[]
  disabled?: boolean
  /** Ô chọn đơn vị cơ bản (gắn với form để hiện lỗi) — đặt ở cột đầu dòng đơn vị gốc. */
  baseUnitSelect: ReactNode
  /** Hệ số đã lưu theo đơn vị (đang sửa hàng). Đổi hệ số đơn vị đã có lịch sử kho / bán bị BE chặn (D4). */
  savedFactors?: Record<string, number>
}

/** BE 20/11 (K7): giới hạn ô nhập — vượt trả 400. */
const MAX_CONVERSION_FACTOR = INPUT_LIMITS.factor

/** Đơn vị đã lưu mà đang bị đổi hệ số quy đổi. Hàm thuần để test. */
export function changedSavedUnits(rows: DrugConversionInput[], saved?: Record<string, number>): DrugConversionInput[] {
  if (!saved) return []
  return rows.filter((r) => r.unitId && saved[r.unitId] !== undefined && saved[r.unitId] !== r.factor)
}

const emptyRow = (): DrugConversionInput => ({
  unitId: '',
  factor: 1,
  allowLooseSale: true,
  sellPrice: 0,
})

/** Cột: Đơn vị | Quy đổi | Giá bán | Mã vạch | Bán trực tiếp | xoá. `items-start`: lỗi dưới 1 ô không kéo lệch ô khác. */
const ROW = 'grid grid-cols-[minmax(9rem,1.2fr)_10rem_8rem_minmax(8rem,1fr)_5.5rem_2rem] items-start gap-x-3'
/** Ô chỉ xem cùng dáng với ô nhập (h-8, viền, bo 8px). */
const READONLY_BOX = 'bg-muted text-muted-foreground flex h-8 items-center rounded-[8px] border px-3 text-sm'

/**
 * Bảng đơn vị như KiotViet: dòng đơn vị cơ bản ở trên, các đơn vị quy đổi bên dưới, "+ Thêm đơn vị".
 * Lỗi tính lại mỗi lần đổi → thấy ngay lúc gõ, không đợi server trả 400.
 */
export function DrugUnitConversionEditor({ value, onChange, baseUnitId, units, disabled, baseUnitSelect, savedFactors }: Props) {
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? ''
  const baseName = unitName(baseUnitId).toLowerCase()
  const errors = useMemo(
    () => (baseUnitId ? validateConversions(baseUnitId, value) : []),
    [baseUnitId, value]
  )
  const usedUnitIds = new Set(value.map((r) => r.unitId).filter(Boolean))
  const availableUnits = units.filter((u) => !usedUnitIds.has(u.id))

  const patch = (index: number, next: Partial<DrugConversionInput>) =>
    onChange(value.map((r, i) => (i === index ? { ...r, ...next } : r)))
  const remove = (index: number) => onChange(value.filter((_, i) => i !== index))

  const baseIndex = value.findIndex((r) => r.unitId === baseUnitId && baseUnitId)
  const base = baseIndex >= 0 ? value[baseIndex] : undefined
  // Giữ index gốc để patch/remove đúng dòng sau khi sắp xếp theo hệ số tăng dần.
  const others = value
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => index !== baseIndex)
    .sort((a, b) => a.row.factor - b.row.factor)

  return (
    <div className='space-y-2'>
      <div className={`${ROW} text-muted-foreground text-xs font-medium`}>
        <span className='px-3'>Đơn vị</span>
        {/* Số quy đổi căn phải, chừa chỗ hậu tố đơn vị cơ bản (w-14 + gap) + padding ô. */}
        <span className='pe-[4.625rem] text-end'>Quy đổi</span>
        <span className='pe-3 text-end'>Giá bán</span>
        <span className='px-3'>Mã vạch theo đơn vị</span>
        <span className='text-center'>Bán trực tiếp</span>
        <span className='sr-only'>Xoá</span>
      </div>

      <div className={ROW}>
        {baseUnitSelect}
        <div className={`${READONLY_BOX} justify-end text-xs`}>Đơn vị cơ bản</div>
        {/* Giá bán đơn vị cơ bản nhập ở thẻ "Giá vốn, giá bán" — ở đây chỉ xem. */}
        <div
          aria-label='Giá bán đơn vị cơ bản'
          title='Sửa ở thẻ "Giá vốn, giá bán"'
          className={`${READONLY_BOX} justify-end tabular-nums`}
        >
          {base ? formatMoney(base.sellPrice) : ''}
        </div>
        <Input
          aria-label='Mã vạch đơn vị cơ bản'
          placeholder='Tự động'
          value={base?.barcode ?? ''}
          disabled={disabled || !base}
          onChange={(e) => patch(baseIndex, { barcode: e.target.value || undefined })}
        />
        <div className='flex h-8 items-center justify-center'>
          <Checkbox
            aria-label='Bán trực tiếp đơn vị cơ bản'
            className='rounded-[3px]'
            checked={base?.allowLooseSale ?? true}
            disabled={disabled || !base}
            onCheckedChange={(v) => patch(baseIndex, { allowLooseSale: !!v })}
          />
        </div>
        <span />
      </div>

      {others.map(({ row, index }) => (
        <div key={index} className={ROW}>
          <Select
            value={row.unitId}
            disabled={disabled}
            onValueChange={(unitId) => patch(index, { unitId })}
          >
            <SelectTrigger className='w-full' aria-label='Tên đơn vị'>
              <SelectValue placeholder='Chọn đơn vị' />
            </SelectTrigger>
            <SelectContent>
              {/* Giữ đơn vị của chính dòng này, ẩn đơn vị dòng khác đã dùng → chặn trùng tại nguồn. */}
              {[...availableUnits, ...units.filter((u) => u.id === row.unitId)].map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className='space-y-1'>
            <div className='flex h-8 items-center gap-1.5'>
              <span className='text-muted-foreground w-3 shrink-0 text-center text-xs'>=</span>
              <Input
                type='number'
                inputMode='numeric'
                min={1}
                max={MAX_CONVERSION_FACTOR}
                aria-label={`Số ${baseName || 'đơn vị cơ bản'} trong 1 ${unitName(row.unitId).toLowerCase() || 'đơn vị này'}`}
                className='min-w-0 flex-1 text-end'
                value={row.factor}
                disabled={disabled}
                onChange={(e) => patch(index, { factor: Number(e.target.value) })}
              />
              <span className='text-muted-foreground w-14 shrink-0 truncate text-xs' title={baseName}>
                {baseName}
              </span>
            </div>
            {/* Đọc thành câu: 1 hộp = 10 viên. */}
            {row.unitId && baseName && (
              <p className='text-muted-foreground ps-[1.125rem] text-xs'>
                1 {unitName(row.unitId).toLowerCase()} = {row.factor} {baseName}
              </p>
            )}
          </div>
          <MoneyInput
            aria-label='Giá bán'
            className='text-end'
            value={row.sellPrice}
            disabled={disabled}
            onChange={(v) => patch(index, { sellPrice: v ?? 0 })}
          />
          <Input
            aria-label='Mã vạch'
            placeholder='Tự động'
            value={row.barcode ?? ''}
            disabled={disabled}
            onChange={(e) => patch(index, { barcode: e.target.value || undefined })}
          />
          <div className='flex h-8 items-center justify-center'>
            <Checkbox
              aria-label='Bán trực tiếp'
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
      ))}

      <Button
        type='button'
        variant='link'
        size='sm'
        className='h-auto px-0'
        disabled={disabled || !baseUnitId || availableUnits.length === 0}
        onClick={() => onChange([...value, emptyRow()])}
      >
        <Plus className='size-4' /> Thêm đơn vị
      </Button>

      {changedSavedUnits(value, savedFactors).map((r) => (
        <p key={r.unitId} className='text-amber-700 dark:text-amber-400 text-sm'>
          {unitName(r.unitId)} đã lưu với quy cách 1 = {savedFactors![r.unitId]} {baseName}. Hàng đã có tồn kho, lịch
          sử nhập, bảng giá hoặc đã bán thì không đổi được quy cách — muốn đổi, hãy thêm đơn vị mới (vd. "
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
