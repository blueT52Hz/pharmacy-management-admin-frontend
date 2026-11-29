import { useMemo, useState } from 'react'
import {
  getCoreRowModel,
  useReactTable,
  type PaginationState,
  type RowSelectionState,
} from '@tanstack/react-table'
import type { DqgTransaction } from '@/api/contract'
import { useDqgTransactions } from '@/api/hooks/use-dqg'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { SimpleDataTable } from '@/components/data-table'
import { DqgQueueActions } from './dqg-queue-actions'
import { dqgQueueColumns, isSendable } from './dqg-queue-columns'
import { DqgQueueDetailDialog } from './dqg-queue-detail-dialog'
import { DqgQueueToolbar, type QueueFilters } from './dqg-queue-toolbar'

const EMPTY_ROWS: DqgTransaction[] = []

export function DqgQueueTable({ initialBranchId }: { initialBranchId?: string }) {
  const [filters, setFilters] = useState<QueueFilters>({ branchId: initialBranchId })
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [detailId, setDetailId] = useState<string>()
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const canWrite = useCan('dqg:write')
  const debouncedSearch = useDebouncedValue(filters.search?.trim() ?? '', 300)

  // Handler trả mới nhất trước. Poll 10s chỉ khi còn bản ghi accepted/processing
  // và tab đang hiện (xem useDqgTransactions).
  const { data, isLoading, error } = useDqgTransactions(
    {
      status: filters.status,
      docType: filters.docType,
      branchId: filters.branchId,
      from: filters.from || undefined,
      to: filters.to || undefined,
      search: debouncedSearch || undefined,
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
    },
    { pollWhilePending: true }
  )

  const columns = useMemo(() => dqgQueueColumns((tx) => setDetailId(tx.id), canWrite), [canWrite])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.hits ?? EMPTY_ROWS,
    columns,
    pageCount: data?.totalPages ?? 0,
    manualPagination: true,
    state: { pagination, rowSelection },
    getRowId: (row) => row.id,
    enableRowSelection: (row) => isSendable(row.original),
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
  })

  if (error) {
    return (
      <Alert variant='destructive'>
        <AlertTitle>Không tải được hàng đợi liên thông</AlertTitle>
        <AlertDescription>
          {getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}
        </AlertDescription>
      </Alert>
    )
  }

  const isFiltered = !!(filters.status || filters.docType || filters.branchId || filters.search || filters.from || filters.to)

  return (
    <>
      <SimpleDataTable
        table={table}
        columnCount={columns.length}
        isLoading={isLoading}
        emptyText={
          isFiltered
            ? 'Không có bản ghi nào khớp điều kiện lọc'
            : 'Chưa có chứng từ nào cần liên thông'
        }
        toolbar={
          <div className='flex flex-col gap-3'>
            <DqgQueueActions
              branchId={filters.branchId}
              selectedIds={Object.keys(rowSelection)}
              onSent={() => setRowSelection({})}
            />
            <DqgQueueToolbar
              filters={filters}
              onChange={(f) => {
                setFilters(f)
                setPagination((p) => ({ ...p, pageIndex: 0 }))
                setRowSelection({})
              }}
            />
          </div>
        }
      />
      <DqgQueueDetailDialog
        id={detailId}
        onOpenChange={(open) => !open && setDetailId(undefined)}
      />
    </>
  )
}
