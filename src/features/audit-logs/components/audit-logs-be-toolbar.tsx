import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import { AUDIT_ACTION_LABELS, BE_AUDIT_ACTIONS, type AuditLog } from '@/api/contract'
import { BE_AUDIT_ENTITY_LABELS } from '@/api/adapters/be-audit-describe'
import { useBranches } from '@/api/hooks/use-branches'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BeMissing } from '@/components/be-missing'
import { SingleSelectFilter } from './audit-logs-toolbar'

const toOptions = (labels: Record<string, string>, keys: readonly string[]) =>
  keys.map((value) => ({ value, label: labels[value] ?? value }))

/** Ô ngày gắn vào column filter kiểu string (đồng bộ URL như các Select). */
function DateFilter({ table, columnId, label }: { table: Table<AuditLog>; columnId: string; label: string }) {
  const value = (table.getState().columnFilters.find((f) => f.id === columnId)?.value ?? '') as string
  const onChange = (v: string) =>
    table.setColumnFilters((prev) => [
      ...prev.filter((f) => f.id !== columnId),
      ...(v ? [{ id: columnId, value: v }] : []),
    ])
  return (
    <label className='text-muted-foreground flex items-center gap-1 text-sm'>
      {label}
      <Input type='date' value={value} onChange={(e) => onChange(e.target.value)} className='h-8 w-36' />
    </label>
  )
}

/**
 * Toolbar nhật ký chế độ BE. Chỉ lọc theo tham số DTO BE: loại đối tượng, hành động (4 enum), MỘT chi nhánh,
 * khoảng ngày. Tìm theo nội dung và lọc nhiều chi nhánh BE chưa có → khoá + BeMissing.
 * `branches` (BE đã lọc theo phạm vi) chỉ còn 1 chi nhánh = user phạm vi chi nhánh → khoá cố định chi nhánh mình.
 */
export function AuditLogsBeToolbar({ table }: { table: Table<AuditLog> }) {
  const { data: branches = [] } = useBranches()
  const lockedBranch = branches.length === 1 ? branches[0] : null
  const isFiltered = table.getState().columnFilters.length > 0

  return (
    <div className='flex flex-1 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
      <BeMissing className='no-underline'>
        <Input
          disabled
          placeholder='Tìm theo nội dung...'
          title='BE chưa hỗ trợ tìm theo nội dung'
          className='h-8 w-full sm:w-56'
        />
      </BeMissing>
      <SingleSelectFilter
        table={table}
        columnId='entityType'
        placeholder='Mọi đối tượng'
        options={toOptions(BE_AUDIT_ENTITY_LABELS, Object.keys(BE_AUDIT_ENTITY_LABELS))}
      />
      <SingleSelectFilter
        table={table}
        columnId='action'
        placeholder='Mọi hành động'
        options={toOptions(AUDIT_ACTION_LABELS, BE_AUDIT_ACTIONS)}
      />
      {lockedBranch ? (
        <Select value={lockedBranch.id} disabled>
          <SelectTrigger size='sm' className='h-8 w-44'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={lockedBranch.id}>{lockedBranch.name}</SelectItem>
          </SelectContent>
        </Select>
      ) : (
        <SingleSelectFilter
          table={table}
          columnId='branchId'
          placeholder='Mọi chi nhánh'
          options={branches.map((b) => ({ value: b.id, label: b.name }))}
        />
      )}
      <Button variant='outline' size='sm' className='h-8' disabled title='BE chỉ nhận một chi nhánh mỗi lần lọc'>
        <BeMissing>Nhiều chi nhánh</BeMissing>
      </Button>
      <DateFilter table={table} columnId='fromDate' label='Từ' />
      <DateFilter table={table} columnId='toDate' label='Đến' />
      {isFiltered && (
        <Button variant='ghost' onClick={() => table.resetColumnFilters()} className='h-8 px-2 lg:px-3'>
          Bỏ lọc
          <Cross2Icon className='ms-2 h-4 w-4' />
        </Button>
      )}
    </div>
  )
}
