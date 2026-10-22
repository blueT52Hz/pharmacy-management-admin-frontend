import { useEffect, useState } from 'react'
import { Pencil } from 'lucide-react'
import type { SupplierGroup } from '@/api/contract'
import { useSupplierGroups } from '@/api/hooks/use-supplier-groups'
import { isRealDomain } from '@/api/real-domains'
import { BeMissingNote } from '@/components/be-missing'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { SupplierGroupDialog } from './supplier-group-dialog'

const ALL = '__all'

/** "Nhóm nhà cung cấp" như KiotViet: dropdown "Tất cả các nhóm" + Tạo mới; bút sửa nhóm đang chọn. */
export function SupplierGroupFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  // Chế độ BE: BE chưa có nhóm NCC → bộ lọc khoá (useSupplierGroups cũng tắt, không có nhóm để chọn).
  if (isRealDomain('supplier')) {
    return (
      <FilterSection title='Nhóm nhà cung cấp' beMissing>
        <Select value={ALL} disabled>
          <SelectTrigger aria-label='Lọc theo nhóm nhà cung cấp' className='h-8 w-full'><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value={ALL}>Tất cả các nhóm</SelectItem></SelectContent>
        </Select>
        <BeMissingNote />
      </FilterSection>
    )
  }
  return <MockSupplierGroupFilterSection value={value} onChange={onChange} />
}

function MockSupplierGroupFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data: groups = [], isSuccess } = useSupplierGroups()
  const canEdit = useCan('supplier:update')
  const [dialog, setDialog] = useState<{ group?: SupplierGroup } | null>(null)
  const selected = groups.find((g) => g.id === value)

  // Nhóm đang lọc vừa bị xoá → bỏ lọc nhóm.
  useEffect(() => {
    if (isSuccess && value && !selected) onChange(undefined)
  }, [isSuccess, value, selected]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FilterSection
      title='Nhóm nhà cung cấp'
      active={Boolean(value)}
      action={canEdit ? (
        <Button variant='link' size='sm' className='h-auto p-0' onClick={() => setDialog({})}>Tạo mới</Button>
      ) : undefined}
    >
      <div className='flex items-center gap-1'>
        <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
          <SelectTrigger aria-label='Lọc theo nhóm nhà cung cấp' className='h-8 min-w-0 flex-1'><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả các nhóm</SelectItem>
            {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {canEdit && selected && (
          <Button variant='ghost' size='icon' className='size-8 shrink-0' aria-label={`Sửa nhóm ${selected.name}`}
            onClick={() => setDialog({ group: selected })}>
            <Pencil className='size-3.5' />
          </Button>
        )}
      </div>
      <SupplierGroupDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} group={dialog?.group} />
    </FilterSection>
  )
}
