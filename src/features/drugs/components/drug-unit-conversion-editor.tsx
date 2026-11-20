import { useMemo, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { INPUT_LIMITS, type DrugConversionInput, type Unit } from '@/api/contract'
import { validateConversions } from '@/lib/unit-conversion'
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
const MAX_SELL_PRICE = INPUT_LIMITS.price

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

/** Cột: Đơn vị | Quy đổi | Giá bán | Mã vạch | Bán trực tiếp | xoá. */
const ROW = 'grid grid-cols-[minmax(0,1.3fr)_7rem_8rem_minmax(0,1fr)_7.5rem_2rem] items-center gap-3'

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
      <div className={`${ROW} text-muted-foreground text-xs`}>
        <span>Đơn vị</span>
        <span>Giá trị quy đổi</span>
        <span className='text-end'>Giá bán</span>
        <span>Mã vạch</span>
        <span />
        <span />
      </div>

      <div className={ROW}>
        {baseUnitSelect}
        <span className='text-muted-foreground text-xs'>Đơn vị cơ bản</span>
        <Input
          type='number'
          min={0}
          max={MAX_SELL_PRICE}
          aria-label='Giá bán đơn vị cơ bản'
          className='text-end'
          value={base?.sellPrice ?? ''}
          disabled={disabled || !base}
          onChange={(e) => patch(baseIndex, { sellPrice: Number(e.target.value) })}
        />
        <Input
          aria-label='Mã vạch đơn vị cơ bản'
          placeholder='Tự động'
          value={base?.barcode ?? ''}
          disabled={disabled || !base}
          onChange={(e) => patch(baseIndex, { barcode: e.target.value || undefined })}
        />
        <label className='flex items-center gap-2 text-sm'>
          <Checkbox
            className='rounded-[3px]'
            checked={base?.allowLooseSale ?? true}
            disabled={disabled || !base}
            onCheckedChange={(v) => patch(baseIndex, { allowLooseSale: !!v })}
          />
          Bán trực tiếp
        </label>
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
          <div className='relative'>
            <Input
              type='number'
              min={1}
              max={MAX_CONVERSION_FACTOR}
              aria-label='Giá trị quy đổi'
              className='pe-10 text-end'
              value={row.factor}
              disabled={disabled}
              onChange={(e) => patch(index, { factor: Number(e.target.value) })}
            />
            <span className='text-muted-foreground pointer-events-none absolute end-2 top-1/2 max-w-9 -translate-y-1/2 truncate text-xs'>
              {baseName}
            </span>
          </div>
          <Input
            type='number'
            min={0}
            max={MAX_SELL_PRICE}
            aria-label='Giá bán'
            className='text-end'
            value={row.sellPrice}
            disabled={disabled}
            onChange={(e) => patch(index, { sellPrice: Number(e.target.value) })}
          />
          <Input
            aria-label='Mã vạch'
            placeholder='Tự động'
            value={row.barcode ?? ''}
            disabled={disabled}
            onChange={(e) => patch(index, { barcode: e.target.value || undefined })}
          />
          <label className='flex items-center gap-2 text-sm'>
            <Checkbox
              className='rounded-[3px]'
              checked={row.allowLooseSale}
              disabled={disabled}
              onCheckedChange={(v) => patch(index, { allowLooseSale: !!v })}
            />
            Bán trực tiếp
          </label>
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
