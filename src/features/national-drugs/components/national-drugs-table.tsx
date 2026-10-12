import { useEffect, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import type { NationalDrugRow, NationalSearchField } from '@/api/contract'
import { useNationalDrugRows } from '@/api/hooks/use-national-drugs'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { nationalDrugsColumns as columns } from './national-drugs-columns'

const route = getRouteApi('/_authenticated/national-drugs/')

const EMPTY_ROWS: NationalDrugRow[] = []

const SEARCH_FIELD_LABELS: Record<NationalSearchField, string> = {
  name: 'Tên thuốc',
  registration: 'Số đăng ký',
  generic: 'Hoạt chất',
  manufacturer: 'Hãng SX',
}

export function NationalDrugsTable() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const field: NationalSearchField = search.searchField ?? 'name'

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
    state: { globalFilter, pagination },
    getCoreRowModel: getCoreRowModel(),
    onPaginationChange,
    onGlobalFilterChange,
  })

  useEffect(() => {
    ensurePageInRange(pageCount)
  }, [pageCount, ensurePageInRange])

  return (
    <div className='flex min-w-0 flex-1 flex-col gap-4'>
      <div role='toolbar' className='flex flex-wrap items-center gap-2'>
        <div className='flex h-9 flex-1 items-center rounded-md border sm:max-w-md'>
          <Select
            value={field}
            onValueChange={(v) =>
              navigate({ search: (prev) => ({ ...prev, searchField: v as NationalSearchField, page: undefined }), replace: true })
            }
          >
            <SelectTrigger className='h-full w-40 rounded-e-none border-0 border-e shadow-none'><SelectValue /></SelectTrigger>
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
      </div>
      <div className='overflow-x-auto rounded-md border'>
        <Table className='min-w-xl'>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} colSpan={header.colSpan}>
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
                  <TableCell colSpan={columns.length}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className='h-24 text-center'>
                  Không tìm thấy thuốc trong danh mục quốc gia
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className='mt-auto' />
    </div>
  )
}
