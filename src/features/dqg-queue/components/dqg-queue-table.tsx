import { useMemo, useState } from 'react'
import {
  getCoreRowModel,
  useReactTable,
  type PaginationState,
} from '@tanstack/react-table'
import type { DqgTransaction } from '@/api/contract'
import { useDqgTransactions } from '@/api/hooks/use-dqg'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { SimpleDataTable } from '@/components/data-table'
import { dqgQueueColumns } from './dqg-queue-columns'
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

  // Handler trả mới nhất trước. Poll 10s chỉ khi còn bản ghi accepted/processing
  // và tab đang hiện (xem useDqgTransactions).
  const { data, isLoading, error } = useDqgTransactions(
    {
      ...filters,
      page: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
    },
    { pollWhilePending: true }
  )

  const columns = useMemo(() => dqgQueueColumns((tx) => setDetailId(tx.id)), [])

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY_ROWS,
    columns,
    pageCount: Math.ceil((data?.total ?? 0) / pagination.pageSize),
    manualPagination: true,
    state: { pagination },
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

  const isFiltered = !!(filters.status || filters.docType || filters.branchId)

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
          <DqgQueueToolbar
            filters={filters}
            onChange={(f) => {
              setFilters(f)
              setPagination((p) => ({ ...p, pageIndex: 0 }))
            }}
          />
        }
      />
      <DqgQueueDetailDialog
        id={detailId}
        onOpenChange={(open) => !open && setDetailId(undefined)}
      />
    </>
  )
}
