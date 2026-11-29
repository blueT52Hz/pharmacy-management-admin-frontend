import { toast } from 'sonner'
import type { Unit } from '@/api/contract'
import {
  useNationalUnits, useNationalUnitSuggestions, useSetUnitNationalCode,
} from '@/api/hooks/use-units'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const NONE = '__none__'

/**
 * Ô "Mã CSDL Dược" của đơn vị: chọn từ danh mục đơn vị quốc gia (có "Không có") và nút áp gợi ý. Chỉ người có
 * `unit:update` sửa được; còn lại chỉ xem. Lưu ngay khi chọn.
 */
export function UnitNationalCodeCell({ unit }: { unit: Unit }) {
  const canUpdate = useCan('unit:update')
  const { data: nationalUnits = [] } = useNationalUnits()
  const { data: suggestions } = useNationalUnitSuggestions(canUpdate)
  const save = useSetUnitNationalCode()
  const current = unit.nationalUnitCode ?? null
  const nameOf = (code: string) => nationalUnits.find((n) => n.code === code)?.name
  const suggested = suggestions?.find((s) => s.unitId === unit.id)?.suggestedCode ?? null

  const apply = (code: string | null) =>
    save.mutate(
      { id: unit.id, nationalUnitCode: code },
      {
        onSuccess: () => toast.success(code ? `Đã ghép "${unit.name}" với mã ${code}` : `Đã bỏ ghép mã của "${unit.name}"`),
        onError: (e) => toast.error(getApiError(e)?.message ?? 'Không lưu được mã CSDL Dược'),
      }
    )

  if (!canUpdate) {
    return current ? (
      <span title={nameOf(current)}>
        <span className='font-mono text-sm'>{current}</span>
        {nameOf(current) && <span className='text-muted-foreground'> · {nameOf(current)}</span>}
      </span>
    ) : (
      <span className='text-muted-foreground'>—</span>
    )
  }

  const showSuggestion = !!suggested && suggested !== current
  return (
    <div className='flex min-w-56 flex-wrap items-center gap-2'>
      <Select value={current ?? NONE} onValueChange={(v) => apply(v === NONE ? null : v)} disabled={save.isPending}>
        <SelectTrigger size='sm' className='h-8 w-44' aria-label={`Mã CSDL Dược của ${unit.name}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Không có</SelectItem>
          {current && !nameOf(current) && <SelectItem value={current}>{current}</SelectItem>}
          {nationalUnits.map((n) => (
            <SelectItem key={n.code} value={n.code}>
              {n.name} ({n.code})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showSuggestion && (
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='h-8'
          disabled={save.isPending}
          title='Áp dụng mã gợi ý'
          onClick={() => apply(suggested)}
        >
          Gợi ý: {nameOf(suggested) ?? suggested}
        </Button>
      )}
    </div>
  )
}
