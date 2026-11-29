import {
  DQG_DOC_TYPE_LABELS,
  DQG_TX_STATUS_LABELS,
  type DqgDocType,
  type DqgTxStatus,
} from '@/api/contract'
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

export type QueueFilters = {
  status?: DqgTxStatus
  docType?: DqgDocType
  branchId?: string
  search?: string
  from?: string
  to?: string
}

const ALL = '__all__'

type FilterSelectProps = {
  value?: string
  onChange: (v?: string) => void
  placeholder: string
  options: { value: string; label: string }[]
}

function FilterSelect({ value, onChange, placeholder, options }: FilterSelectProps) {
  return (
    <Select
      value={value ?? ALL}
      onValueChange={(v) => onChange(v === ALL ? undefined : v)}
    >
      <SelectTrigger size='sm' className='w-44'>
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

const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

/** Lọc theo trạng thái, loại chứng từ, chi nhánh. Lọc do handler làm (phân trang server). */
export function DqgQueueToolbar({
  filters,
  onChange,
}: {
  filters: QueueFilters
  onChange: (f: QueueFilters) => void
}) {
  const { data: branches = [] } = useBranches()
  const isFiltered = !!(filters.status || filters.docType || filters.branchId || filters.search || filters.from || filters.to)

  return (
    <div data-tour='dqg-queue-filters' className='flex flex-wrap items-center gap-2'>
      <Input
        aria-label='Tìm chứng từ'
        placeholder='Tìm mã chứng từ, mã giao dịch...'
        value={filters.search ?? ''}
        onChange={(e) => onChange({ ...filters, search: e.target.value || undefined })}
        className='h-8 w-56'
      />
      <FilterSelect
        placeholder='Mọi trạng thái'
        value={filters.status}
        options={toOptions(DQG_TX_STATUS_LABELS)}
        onChange={(v) => onChange({ ...filters, status: v as DqgTxStatus | undefined })}
      />
      <FilterSelect
        placeholder='Mọi loại chứng từ'
        value={filters.docType}
        options={toOptions(DQG_DOC_TYPE_LABELS)}
        onChange={(v) => onChange({ ...filters, docType: v as DqgDocType | undefined })}
      />
      <FilterSelect
        placeholder='Mọi chi nhánh'
        value={filters.branchId}
        options={branches.map((b) => ({ value: b.id, label: b.name }))}
        onChange={(v) => onChange({ ...filters, branchId: v })}
      />
      <Input
        type='date'
        aria-label='Từ ngày'
        value={filters.from ?? ''}
        max={filters.to || undefined}
        onChange={(e) => onChange({ ...filters, from: e.target.value || undefined })}
        className='h-8 w-36'
      />
      <Input
        type='date'
        aria-label='Đến ngày'
        value={filters.to ?? ''}
        min={filters.from || undefined}
        onChange={(e) => onChange({ ...filters, to: e.target.value || undefined })}
        className='h-8 w-36'
      />
      {isFiltered && (
        <Button variant='ghost' size='sm' className='h-8' onClick={() => onChange({})}>
          Bỏ lọc
        </Button>
      )}
    </div>
  )
}
