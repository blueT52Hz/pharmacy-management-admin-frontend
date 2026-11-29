import { useEffect, useState } from 'react'
import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import { AUDIT_ACTION_LABELS, type AuditLog } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DataTableFacetedFilter } from '@/components/data-table/faceted-filter'
import { ENTITY_TYPE_LABELS } from '../data/audit-labels'

const ALL = 'all'

/** Một ô chọn một giá trị, gắn vào column filter kiểu string (đồng bộ lên URL). */
export function SingleSelectFilter({
  table,
  columnId,
  placeholder,
  options,
  disabled,
  tourKey,
}: {
  table: Table<AuditLog>
  columnId: string
  placeholder: string
  options: { value: string; label: string }[]
  disabled?: boolean
  /** Khoá data-tour cho hướng dẫn trang (tuỳ chọn). */
  tourKey?: string
}) {
  const current = (table.getState().columnFilters.find((f) => f.id === columnId)
    ?.value ?? ALL) as string

  const onChange = (v: string) =>
    table.setColumnFilters((prev) => [
      ...prev.filter((f) => f.id !== columnId),
      ...(v === ALL ? [] : [{ id: columnId, value: v }]),
    ])

  return (
    <Select value={current} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger data-tour={tourKey} size='sm' className='h-8 w-44'>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{placeholder}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Ô tìm có debounce 300ms: mỗi lần gõ đổi URL và gọi lại API (cùng lý do
 * với DrugsToolbar). Loại đối tượng và hành động handler chỉ nhận MỘT giá trị
 * nên dùng Select; chi nhánh nhận nhiều nên dùng faceted filter.
 */
export function AuditLogsToolbar({ table }: { table: Table<AuditLog> }) {
  const { data: branches = [] } = useBranches()
  const globalFilter = (table.getState().globalFilter as string) ?? ''
  const [text, setText] = useState(globalFilter)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.trim() !== globalFilter) table.setGlobalFilter(text)
    }, 300)
    return () => clearTimeout(timer)
  }, [text, globalFilter, table])

  const isFiltered =
    table.getState().columnFilters.length > 0 || globalFilter !== ''

  return (
    <div className='flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2'>
      <Input
        data-tour='audit-logs-search'
        placeholder='Tìm theo người thực hiện, đối tượng, nội dung...'
        value={text}
        onChange={(e) => setText(e.target.value)}
        className='h-8 w-full sm:w-72'
      />
      <SingleSelectFilter
        table={table}
        columnId='entityType'
        tourKey='audit-logs-entity-filter'
        placeholder='Mọi đối tượng'
        options={Object.entries(ENTITY_TYPE_LABELS).map(([value, label]) => ({
          value,
          label,
        }))}
      />
      <SingleSelectFilter
        table={table}
        columnId='action'
        tourKey='audit-logs-action-filter'
        placeholder='Mọi hành động'
        options={Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({
          value,
          label,
        }))}
      />
      {branches.length > 1 && (
        <DataTableFacetedFilter
          column={table.getColumn('branchId')}
          title='Chi nhánh'
          options={branches.map((b) => ({ label: b.name, value: b.id }))}
        />
      )}
      {isFiltered && (
        <Button
          variant='ghost'
          onClick={() => {
            setText('')
            table.resetColumnFilters()
            table.setGlobalFilter('')
          }}
          className='h-8 px-2 lg:px-3'
        >
          Bỏ lọc
          <Cross2Icon className='ms-2 h-4 w-4' />
        </Button>
      )}
    </div>
  )
}
