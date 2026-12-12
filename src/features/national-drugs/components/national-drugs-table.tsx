import { useEffect, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { DrugSourceFilter, LeafletLevel, NationalDrugRow, NationalSearchField } from '@/api/contract'
import { useNationalDrugRows } from '@/api/hooks/use-national-drugs'
import { isRealDomain } from '@/api/real-domains'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { DataTablePagination, FIXED_TABLE_FRAME_CLASS, STICKY_TABLE_HEADER_CLASS } from '@/components/data-table'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { usePersistedColumnVisibility } from '@/features/drugs/components/use-persisted-column-visibility'
import { shouldOpenRowDetail } from '../catalog-drug-detail-view'
import { isLeafletFilterActive, LEAFLET_LEVEL_LABELS, leafletQueryFromUrl } from '../leaflet-filter'
import { NATIONAL_DRUGS_DEFAULT_HIDDEN_COLUMNS, nationalDrugsColumns as columns } from './national-drugs-columns'
import { CatalogDrugDetailDialog } from './catalog-drug-detail-dialog'
import { NationalDrugsExportButton } from './national-drugs-export-button'
import { NationalDrugsPrimaryButtons } from './national-drugs-primary-buttons'
import { NationalDrugsSyncButton } from './national-drugs-sync-button'

const route = getRouteApi('/_authenticated/drug-catalog/')

const EMPTY_ROWS: NationalDrugRow[] = []

const SEARCH_FIELD_LABELS: Record<NationalSearchField, string> = {
  name: 'Tên thuốc',
  registration: 'Số đăng ký',
  generic: 'Hoạt chất',
  manufacturer: 'Hãng SX',
}

/** Bộ lọc nguồn: 'all' chỉ có ở ô chọn, trên URL là không có `source`. */
const SOURCE_LABELS: Record<DrugSourceFilter | 'all', string> = {
  all: 'Tất cả nguồn',
  DQG: 'CSDL Dược QG',
  MANUAL: 'Tự thêm',
}

export function NationalDrugsTable() {
  const [detailId, setDetailId] = useState<string | null>(null)
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const field: NationalSearchField = search.searchField ?? 'name'
  const source = search.source
  const leafletQuery = leafletQueryFromUrl(search)
  const filtersActive = isLeafletFilterActive(search) || !!source
  const [columnVisibility, setColumnVisibility] = usePersistedColumnVisibility(
    'national-drugs-columns',
    NATIONAL_DRUGS_DEFAULT_HIDDEN_COLUMNS,
  )

  const { globalFilter, onGlobalFilterChange, pagination, onPaginationChange, ensurePageInRange } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: 15 },
    globalFilter: { enabled: true, key: 'filter', trim: true },
  })

  // Ô tìm debounce 300ms vì mỗi lần gõ đều đổi URL và gọi lại API.
  const [value, setValue] = useState(globalFilter ?? '')
  const debounced = useDebouncedValue(value, 300)
  useEffect(() => {
    // Chỉ ghi khi khác URL — tránh lần mount đầu reset về trang 1.
    if (debounced.trim() !== (globalFilter ?? '')) onGlobalFilterChange?.(debounced)
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading } = useNationalDrugRows({
    q: globalFilter ?? '',
    searchField: field,
    source,
    ...leafletQuery,
    // pageIndex đếm từ 0, API đếm từ 1.
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
  })

  const total = data?.total ?? 0
  const pageCount = Math.ceil(total / pagination.pageSize)

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY_ROWS,
    columns,
    pageCount,
    getRowId: (r) => r.nationalDrugId,
    // Lọc và phân trang do handler làm, không làm ở client.
    manualPagination: true,
    manualFiltering: true,
    state: { columnVisibility, globalFilter, pagination },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    onPaginationChange,
    onGlobalFilterChange,
  })

  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  const visibleCount = table.getVisibleLeafColumns().length

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-4'>
      <div role='toolbar' className='flex flex-wrap items-center gap-2'>
        <div data-tour='national-drugs-search' className='flex h-8 flex-1 items-center rounded-md border sm:max-w-md'>
          <Select
            value={field}
            onValueChange={(v) =>
              navigate({ search: (prev) => ({ ...prev, searchField: v as NationalSearchField, page: undefined }), replace: true })
            }
          >
            <SelectTrigger size='sm' className='h-full w-40 rounded-e-none border-0 border-e shadow-none'><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.entries(SEARCH_FIELD_LABELS) as [NationalSearchField, string][]).map(([v, l]) => (
                <SelectItem key={v} value={v}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={`Tìm theo ${SEARCH_FIELD_LABELS[field].toLowerCase()}`}
            className='h-full border-0 shadow-none focus-visible:ring-0'
          />
        </div>
        {/* Chế độ mock: handler không lọc theo nguồn, ẩn ô để khỏi gây hiểu nhầm. */}
        {isRealDomain('national-drug') && <Select
          value={source ?? 'all'}
          onValueChange={(v) =>
            // Đổi nguồn: về trang 1 (trang hiện tại có thể vượt số trang của nguồn mới).
            navigate({
              search: (prev) => ({ ...prev, source: v === 'all' ? undefined : (v as DrugSourceFilter), page: undefined }),
              replace: true,
            })
          }
        >
          <SelectTrigger data-tour='national-drugs-source' size='sm' className='w-40' aria-label='Lọc theo nguồn'><SelectValue /></SelectTrigger>
          <SelectContent>
            {(Object.entries(SOURCE_LABELS) as [DrugSourceFilter | 'all', string][]).map(([v, l]) => (
              <SelectItem key={v} value={v}>{l}</SelectItem>
            ))}
          </SelectContent>
        </Select>}
        <div data-tour='national-drugs-leaflet-filter' className='flex flex-wrap items-center gap-2'>
          <Select
            value={search.leafletLevel ?? 'all'}
            onValueChange={(v) =>
              navigate({
                search: (prev) => ({ ...prev, leafletLevel: v === 'all' ? undefined : (v as LeafletLevel), page: undefined }),
                replace: true,
              })
            }
          >
            <SelectTrigger size='sm' className='w-40' aria-label='Lọc theo HDSD'><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>HDSD: Tất cả</SelectItem>
              {(Object.entries(LEAFLET_LEVEL_LABELS) as [LeafletLevel, string][]).map(([v, l]) => (
                <SelectItem key={v} value={v}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className='flex items-center gap-2'>
            <Switch
              id='leaflet-priority'
              checked={leafletQuery.leafletPriority}
              onCheckedChange={(on) =>
                // Bật là mặc định → không ghi URL; chỉ ghi `false` khi tắt.
                navigate({ search: (prev) => ({ ...prev, leafletPriority: on ? undefined : false, page: undefined }), replace: true })
              }
            />
            <Label htmlFor='leaflet-priority' className='text-sm font-normal'>Xếp thuốc đã có HDSD lên đầu</Label>
          </div>
          {filtersActive && (
            <Button
              variant='ghost'
              size='sm'
              onClick={() =>
                navigate({
                  search: (prev) => ({ ...prev, source: undefined, leafletPriority: undefined, leafletLevel: undefined, page: undefined }),
                  replace: true,
                })
              }
            >
              Bỏ lọc
            </Button>
          )}
        </div>
        <div className='ms-auto flex flex-wrap items-center gap-2'>
          <NationalDrugsPrimaryButtons />
          <NationalDrugsSyncButton />
          <NationalDrugsExportButton query={{ q: globalFilter ?? '', searchField: field, source, ...leafletQuery }} />
          <DataTableViewOptions table={table} />
        </div>
      </div>
      <div data-tour='national-drugs-table' className={FIXED_TABLE_FRAME_CLASS}>
        <Table className='min-w-xl' containerClassName='h-full overflow-auto'>
          {/* Nền mờ + chữ phụ cho tiêu đề → tách rõ khỏi dữ liệu mà không cần kẻ đậm. */}
          <TableHeader className={STICKY_TABLE_HEADER_CLASS}>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className='hover:bg-transparent'>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} colSpan={header.colSpan} className='text-muted-foreground h-10 text-xs font-semibold'>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: pagination.pageSize }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={visibleCount}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  tabIndex={0}
                  className='cursor-pointer'
                  aria-label={`Xem chi tiết ${row.original.name}`}
                  onClick={(e) => {
                    if (shouldOpenRowDetail(e.target, e.currentTarget)) setDetailId(row.original.drugId ?? row.original.nationalDrugId)
                  }}
                  onKeyDown={(e) => {
                    // Chỉ khi chính dòng đang focus, để Enter/Space trên nút bên trong vẫn làm việc của nút.
                    if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
                      e.preventDefault()
                      setDetailId(row.original.drugId ?? row.original.nationalDrugId)
                    }
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={visibleCount} className='h-24 text-center'>
                  Không tìm thấy thuốc trong danh mục quốc gia
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className='mt-auto' />
      <CatalogDrugDetailDialog drugId={detailId} onClose={() => setDetailId(null)} />
    </div>
  )
}
