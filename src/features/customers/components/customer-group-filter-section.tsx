import { useEffect, useState } from 'react'
import { Pencil } from 'lucide-react'
import type { CustomerGroup } from '@/api/contract'
import { useCustomerGroups } from '@/api/hooks/use-customer-groups'
import { useCustomersSearch } from './use-customers-search'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { CustomerGroupDialog } from './customer-group-dialog'

const ALL = '__all'

/** "Nhóm khách hàng" như KiotViet: dropdown "Tất cả các nhóm" + Tạo mới; bút sửa nhóm đang chọn. */
export function CustomerGroupFilterSection({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  // Nhóm của chi nhánh đang xem (URL), không phải chi nhánh làm việc.
  const { data: groups = [], isSuccess } = useCustomerGroups(useCustomersSearch().search.branchId)
  const canEdit = useCan('customer:update')
  const [dialog, setDialog] = useState<{ group?: CustomerGroup } | null>(null)
  const selected = groups.find((g) => g.id === value)

  // Nhóm đang lọc vừa bị xoá → bỏ lọc nhóm.
  useEffect(() => {
    if (isSuccess && value && !selected) onChange(undefined)
  }, [isSuccess, value, selected]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FilterSection
      title='Nhóm khách hàng'
      active={Boolean(value)}
      action={canEdit ? (
        <Button variant='link' size='sm' className='h-auto p-0' onClick={() => setDialog({})}>Tạo mới</Button>
      ) : undefined}
    >
      <div className='flex items-center gap-1'>
        <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
          <SelectTrigger aria-label='Lọc theo nhóm khách hàng' size='sm' className='min-w-0 flex-1'><SelectValue /></SelectTrigger>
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
      <CustomerGroupDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} group={dialog?.group} />
    </FilterSection>
  )
}
