import { useMemo } from 'react'
import { Trash2 } from 'lucide-react'
import type { DrugConversionInput, Unit } from '@/api/contract'
import { validateConversions } from '@/lib/unit-conversion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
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
}

const emptyRow = (): DrugConversionInput => ({
  unitId: '',
  factor: 1,
  allowLooseSale: true,
  sellPrice: 0,
})

export function DrugUnitConversionEditor({
  value,
  onChange,
  baseUnitId,
  units,
  disabled,
}: Props) {
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? ''
  const baseName = unitName(baseUnitId).toLowerCase()

  // Lỗi tính lại mỗi lần value đổi → người dùng thấy ngay lúc đang gõ,
  // không phải đợi bấm Lưu rồi server trả 400.
  const errors = useMemo(
    () => (baseUnitId ? validateConversions(baseUnitId, value) : []),
    [baseUnitId, value]
  )

  const usedUnitIds = new Set(value.map((r) => r.unitId).filter(Boolean))
  const availableUnits = units.filter((u) => !usedUnitIds.has(u.id))

  const patch = (index: number, next: Partial<DrugConversionInput>) =>
    onChange(value.map((r, i) => (i === index ? { ...r, ...next } : r)))

  const remove = (index: number) => onChange(value.filter((_, i) => i !== index))

  // Hiển thị hộp trước, viên sau — đúng cách dược sĩ nghĩ.
  // Giữ index gốc để patch/remove đúng dòng sau khi sắp xếp.
  const ordered = value
    .map((row, index) => ({ row, index }))
    .sort((a, b) => b.row.factor - a.row.factor)

  return (
    <div className='space-y-3'>
      {ordered.map(({ row, index }) => {
        const isBase = row.unitId === baseUnitId
        return (
          <div key={index} className='space-y-2 rounded-md border p-3'>
            <div className='flex flex-wrap items-end gap-3'>
              <div className='min-w-40 flex-1'>
                <Label>Đơn vị</Label>
                <Select
                  value={row.unitId}
                  disabled={disabled}
                  onValueChange={(unitId) =>
                    patch(index, {
                      unitId,
                      // Giữ bất biến: đơn vị gốc luôn có hệ số 1.
                      factor: unitId === baseUnitId ? 1 : row.factor,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder='Chọn đơn vị' />
                  </SelectTrigger>
                  <SelectContent>
                    {/* Giữ lại đơn vị của chính dòng này, ẩn đơn vị dòng khác
                        đã dùng → chặn trùng ngay tại nguồn. */}
                    {[
                      ...availableUnits,
                      ...units.filter((u) => u.id === row.unitId),
                    ].map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='w-32'>
                <Label>Hệ số quy đổi</Label>
                <Input
                  type='number'
                  min={1}
                  value={row.factor}
                  disabled={disabled || isBase}
                  onChange={(e) =>
                    patch(index, { factor: Number(e.target.value) })
                  }
                />
              </div>

              <div className='w-36'>
                <Label>Giá bán</Label>
                <Input
                  type='number'
                  min={0}
                  value={row.sellPrice}
                  disabled={disabled}
                  onChange={(e) =>
                    patch(index, { sellPrice: Number(e.target.value) })
                  }
                />
              </div>

              <div className='w-40'>
                <Label>Mã vạch</Label>
                <Input
                  value={row.barcode ?? ''}
                  disabled={disabled}
                  onChange={(e) =>
                    patch(index, { barcode: e.target.value || undefined })
                  }
                />
              </div>

              <div className='flex items-center gap-2 pb-2'>
                <Switch
                  id={`loose-${index}`}
                  checked={row.allowLooseSale}
                  disabled={disabled}
                  onCheckedChange={(allowLooseSale) =>
                    patch(index, { allowLooseSale })
                  }
                />
                <Label htmlFor={`loose-${index}`}>Cho phép bán</Label>
              </div>

              <Button
                type='button'
                variant='ghost'
                size='icon'
                disabled={disabled || value.length === 1}
                onClick={() => remove(index)}
                aria-label='Xoá đơn vị'
              >
                <Trash2 className='size-4' />
              </Button>
            </div>

            <p className='text-muted-foreground text-xs'>
              {isBase
                ? 'Đơn vị gốc — hệ số luôn bằng 1'
                : row.unitId && baseName
                  ? `1 ${unitName(row.unitId).toLowerCase()} = ${row.factor} ${baseName}`
                  : null}
            </p>
          </div>
        )
      })}

      <Button
        type='button'
        variant='outline'
        size='sm'
        disabled={disabled || availableUnits.length === 0}
        onClick={() => onChange([...value, emptyRow()])}
      >
        Thêm đơn vị
      </Button>

      {errors.length > 0 && (
        <ul className='text-destructive space-y-1 text-sm'>
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
