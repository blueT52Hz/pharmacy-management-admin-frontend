import { useState } from 'react'
import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import { AUDIT_ACTION_LABELS, BE_AUDIT_ACTIONS, type AuditLog } from '@/api/contract'
import { BE_AUDIT_ENTITY_LABELS } from '@/api/adapters/be-audit-describe'
import { useBranches } from '@/api/hooks/use-branches'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import { SingleSelectFilter } from './audit-logs-toolbar'

const toOptions = (labels: Record<string, string>, keys: readonly string[]) =>
  keys.map((value) => ({ value, label: labels[value] ?? value }))

/** Đặt/xoá một column filter (đồng bộ URL qua useTableUrlState). */
function setFilter(table: Table<AuditLog>, columnId: string, value: unknown) {
  const empty = value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
  table.setColumnFilters((prev) => [...prev.filter((f) => f.id !== columnId), ...(empty ? [] : [{ id: columnId, value }])])
}

const filterValue = <T,>(table: Table<AuditLog>, columnId: string) =>
  table.getState().columnFilters.find((f) => f.id === columnId)?.value as T | undefined

/** Ô ngày gắn vào column filter kiểu string (đồng bộ URL như các Select). */
function DateFilter({ table, columnId, label }: { table: Table<AuditLog>; columnId: string; label: string }) {
  return (
    <label className='text-muted-foreground flex items-center gap-1 text-sm'>
      {label}
      <Input
        type='date'
        value={filterValue<string>(table, columnId) ?? ''}
        onChange={(e) => setFilter(table, columnId, e.target.value)}
        className='h-8 w-36'
      />
    </label>
  )
}

/** Tìm theo nội dung: gửi khi Enter/rời ô (mỗi lần gõ không gọi BE). */
function SearchFilter({ table }: { table: Table<AuditLog> }) {
  const current = filterValue<string>(table, 'q') ?? ''
  const [draft, setDraft] = useState(current)
  const commit = () => draft.trim() !== current && setFilter(table, 'q', draft.trim())
  return (
    <Input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      placeholder='Tìm theo nội dung...'
      className='h-8 w-full sm:w-56'
    />
  )
}

/**
 * Toolbar nhật ký chế độ BE: tìm theo nội dung (lý do, trước/sau), loại đối tượng, hành động (4 enum), nhiều chi
 * nhánh, khoảng ngày. `branches` (BE đã lọc theo phạm vi) chỉ còn 1 chi nhánh = user phạm vi chi nhánh → khoá cố
 * định chi nhánh mình (BE trả chi nhánh mình + dữ liệu dùng chung).
 */
export function AuditLogsBeToolbar({ table }: { table: Table<AuditLog> }) {
  const { data: branches = [] } = useBranches()
  const lockedBranch = branches.length === 1 ? branches[0] : null
  const isFiltered = table.getState().columnFilters.length > 0

  return (
    <div className='flex flex-1 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
      {/* key: "Bỏ lọc" xoá URL thì remount để bỏ chữ đang gõ. */}
      <SearchFilter key={filterValue<string>(table, 'q') ?? ''} table={table} />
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
        <div className='w-56'>
          <MultiSelectFilter
            placeholder='Mọi chi nhánh'
            options={branches.map((b) => ({ value: b.id, label: b.name }))}
            value={filterValue<string[]>(table, 'branchIds') ?? []}
            onChange={(ids) => setFilter(table, 'branchIds', ids)}
          />
        </div>
      )}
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
