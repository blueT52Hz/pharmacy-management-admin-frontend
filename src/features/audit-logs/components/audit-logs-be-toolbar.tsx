import { useEffect, useState } from 'react'
import { RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import { AUDIT_ACTION_LABELS, BE_AUDIT_ACTIONS, type AuditLog } from '@/api/contract'
import { BE_AUDIT_ENTITY_LABELS } from '@/api/adapters/be-audit-describe'
import { AUDIT_EVENT_FILTER_MAX, AUDIT_EVENT_OPTIONS, AUDIT_SEVERITY_LABELS } from '@/api/adapters/be-audit-events'
import { useBranches } from '@/api/hooks/use-branches'
import { ActorFilter } from '@/components/actor-filter'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { DateInput } from '@/components/date-input'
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
      <DateInput
        value={filterValue<string>(table, columnId) ?? ''}
        onChange={(v) => setFilter(table, columnId, v)}
        size='sm'
        className='w-36'
      />
    </label>
  )
}

/** Chờ người dùng tích xong mới gửi (đánh giá hiệu năng 2026-11-05: mỗi lần tích 1 mục từng gọi BE ngay). */
const EVENT_DEBOUNCE_MS = 400
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

/**
 * Ô chọn nhiều sự kiện: giữ bản nháp tại chỗ, ghi vào bộ lọc (URL → gọi BE) sau khi ngừng tích 400 ms. URL đổi từ
 * ngoài (Bỏ lọc, F5) thì nháp theo URL. Tối đa 20 mã (giới hạn BE).
 */
function EventFilter({ table }: { table: Table<AuditLog> }) {
  const committed = filterValue<string[]>(table, 'event') ?? []
  const [draft, setDraft] = useState(committed)
  const [lastCommitted, setLastCommitted] = useState(committed)
  // Chỉnh state lúc render khi URL đổi từ ngoài (react.dev "Adjusting some state when a prop changes").
  if (!sameList(committed, lastCommitted)) {
    setLastCommitted(committed)
    setDraft(committed)
  }
  const debounced = useDebouncedValue(draft, EVENT_DEBOUNCE_MS)
  useEffect(() => {
    if (!sameList(debounced, committed)) setFilter(table, 'event', debounced)
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MultiSelectFilter
      placeholder='Mọi sự kiện'
      options={AUDIT_EVENT_OPTIONS}
      value={draft}
      onChange={(events) => {
        const next = events ?? []
        if (next.length > AUDIT_EVENT_FILTER_MAX) {
          toast.warning(`Chỉ lọc tối đa ${AUDIT_EVENT_FILTER_MAX} sự kiện một lần`)
          return
        }
        setDraft(next)
      }}
    />
  )
}

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Khoảng mặc định khi tìm từ khoá mà chưa chọn ngày: 30 ngày gần nhất (BE bắt buộc khoảng ≤ 90 ngày). */
const SEARCH_DEFAULT_DAYS = 30

/**
 * Tìm theo từ khoá (audit v2.1: nhãn đối tượng, lý do, mã chứng từ — không còn tìm trong nội dung trước/sau): gửi
 * khi Enter/rời ô. BE bắt buộc khoảng ngày → chưa chọn ngày thì tự đặt 30 ngày gần nhất.
 */
function SearchFilter({ table }: { table: Table<AuditLog> }) {
  const current = filterValue<string>(table, 'q') ?? ''
  const [draft, setDraft] = useState(current)
  const commit = () => {
    const term = draft.trim()
    if (term === current) return
    table.setColumnFilters((prev) => {
      const next = prev.filter((f) => f.id !== 'q')
      if (!term) return next
      next.push({ id: 'q', value: term })
      const has = (id: string) => next.some((f) => f.id === id && f.value)
      if (!has('fromDate') && !has('toDate')) {
        const to = new Date()
        const from = new Date(to)
        from.setDate(to.getDate() - (SEARCH_DEFAULT_DAYS - 1))
        next.push({ id: 'fromDate', value: isoDay(from) }, { id: 'toDate', value: isoDay(to) })
        toast.info(`Tìm theo từ khoá cần khoảng ngày — đã chọn ${SEARCH_DEFAULT_DAYS} ngày gần nhất`)
      }
      return next
    })
  }
  return (
    <Input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      data-tour='audit-logs-search'
      placeholder='Tìm mã chứng từ, đối tượng, lý do...'
      title='Tìm theo mã chứng từ, tên/mã đối tượng, lý do (≥ 3 ký tự, khoảng ngày ≤ 90 ngày)'
      className='h-8 w-full sm:w-64'
    />
  )
}

/**
 * Toolbar nhật ký chế độ BE: tìm theo từ khoá (mã chứng từ, đối tượng, lý do), loại đối tượng, hành động (4 enum),
 * sự kiện (audit v2.1, ≤ 20), mức nghiêm trọng tối thiểu, nhiều chi nhánh, khoảng ngày. `branches` (BE đã lọc theo phạm vi) chỉ còn 1 chi nhánh = user phạm vi chi nhánh → khoá cố
 * định chi nhánh mình (BE trả chi nhánh mình + dữ liệu dùng chung).
 */
export function AuditLogsBeToolbar({ table, onRefresh, refreshing }: {
  table: Table<AuditLog>
  /** Tải lại trang đầu theo bộ lọc hiện tại (feed không tự tải lại khi quay lại tab). */
  onRefresh?: () => void
  refreshing?: boolean
}) {
  const { data: branches = [] } = useBranches()
  const lockedBranch = branches.length === 1 ? branches[0] : null
  const isFiltered = table.getState().columnFilters.length > 0

  return (
    <div className='flex w-full flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:content-start sm:items-center'>
      {/* key: "Bỏ lọc" xoá URL thì remount để bỏ chữ đang gõ. */}
      <SearchFilter key={filterValue<string>(table, 'q') ?? ''} table={table} />
      <SingleSelectFilter
        table={table}
        columnId='entityType'
        tourKey='audit-logs-entity-filter'
        placeholder='Mọi đối tượng'
        options={toOptions(BE_AUDIT_ENTITY_LABELS, Object.keys(BE_AUDIT_ENTITY_LABELS))}
      />
      <SingleSelectFilter
        table={table}
        columnId='action'
        tourKey='audit-logs-action-filter'
        placeholder='Mọi hành động'
        options={toOptions(AUDIT_ACTION_LABELS, BE_AUDIT_ACTIONS)}
      />
      <div className='w-56'>
        <EventFilter table={table} />
      </div>
      <SingleSelectFilter
        table={table}
        columnId='severity'
        placeholder='Mọi mức độ'
        options={[1, 2].map((lv) => ({ value: String(lv), label: `Từ "${AUDIT_SEVERITY_LABELS[lv as 1 | 2]}" trở lên` }))}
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
      {/* Chọn chi nhánh trước → ô này chỉ còn nhân viên chi nhánh đó (+ người toàn chuỗi). */}
      <ActorFilter
        value={filterValue<string>(table, 'actorId')}
        onChange={(id) => setFilter(table, 'actorId', id)}
        branchIds={lockedBranch ? [lockedBranch.id] : filterValue<string[]>(table, 'branchIds')}
      />
      <DateFilter table={table} columnId='fromDate' label='Từ' />
      <DateFilter table={table} columnId='toDate' label='Đến' />
      {onRefresh && (
        <Button data-tour='audit-logs-refresh' variant='outline' size='sm' className='h-8' onClick={onRefresh} disabled={refreshing}>
          <RotateCw className={cn('size-4', refreshing && 'animate-spin')} />
          Làm mới
        </Button>
      )}
      {isFiltered && (
        <Button variant='ghost' onClick={() => table.resetColumnFilters()} className='h-8 px-2 lg:px-3'>
          Bỏ lọc
          <Cross2Icon className='ms-2 h-4 w-4' />
        </Button>
      )}
    </div>
  )
}
