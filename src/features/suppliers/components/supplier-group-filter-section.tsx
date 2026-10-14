import { useEffect, useState } from 'react'
import { Pencil } from 'lucide-react'
import type { SupplierGroup } from '@/api/contract'
import { useSupplierGroups } from '@/api/hooks/use-supplier-groups'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { SupplierGroupDialog } from './supplier-group-dialog'

const ALL = '__all'

/** "Nhóm nhà cung cấp": Tất cả + từng nhóm; Tạo mới; bút sửa khi rê chuột (KiotViet). */
export function SupplierGroupFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data: groups = [], isSuccess } = useSupplierGroups()
  const canEdit = useCan('supplier:update')
  const [dialog, setDialog] = useState<{ group?: SupplierGroup } | null>(null)

  // Nhóm đang lọc vừa bị xoá → bỏ lọc nhóm.
  useEffect(() => {
    if (isSuccess && value && !groups.some((g) => g.id === value)) onChange(undefined)
  }, [isSuccess, value, groups]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FilterSection
      title='Nhóm nhà cung cấp'
      active={Boolean(value)}
      action={canEdit ? (
        <Button variant='link' size='sm' className='h-auto p-0' onClick={() => setDialog({})}>Tạo mới</Button>
      ) : undefined}
    >
      <RadioGroup className='gap-1.5' value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
        <Label className='flex items-center gap-2 font-normal'><RadioGroupItem value={ALL} /> Tất cả</Label>
        {/* Dòng cao bằng dòng của RadioList (Trạng thái); nút bút nằm đè bên phải, không đẩy chiều cao. */}
        {groups.map((g) => (
          <div key={g.id} className='group relative flex items-center pe-6'>
            <Label className='flex min-w-0 flex-1 items-center gap-2 font-normal'>
              <RadioGroupItem value={g.id} /> <span className='truncate'>{g.name}</span>
            </Label>
            {canEdit && (
              <Button variant='ghost' size='icon'
                className='absolute top-1/2 right-0 size-5 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                aria-label={`Sửa nhóm ${g.name}`} onClick={() => setDialog({ group: g })}>
                <Pencil className='size-3.5' />
              </Button>
            )}
          </div>
        ))}
      </RadioGroup>
      <SupplierGroupDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} group={dialog?.group} />
    </FilterSection>
  )
}
