import { useMemo } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { SalesOrderDetail } from '@/api/contract'
import { useCustomers } from '@/api/hooks/use-customers'
import { useSalesOrders } from '@/api/hooks/use-sales-orders'
import { isRealDomain } from '@/api/real-domains'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { useBranchStore } from '@/stores/branch-store'
import { SimpleDataTable } from '@/components/data-table'
import { SalesOrdersBeTable } from './sales-orders-be-table'
import { createSalesOrdersColumns } from './sales-orders-columns'
import { SalesOrdersToolbar } from './sales-orders-toolbar'

const EMPTY_ROWS: SalesOrderDetail[] = []

/** Chế độ BE → bảng phân trang server; mock toàn phần giữ bảng client như cũ. */
export function SalesOrdersTable() {
  return isRealDomain('sales-order') ? <SalesOrdersBeTable /> : <SalesOrdersMockTable />
}

function SalesOrdersMockTable() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  // queryKey chứa branchId → đổi chi nhánh là thấy hoá đơn của chi nhánh mới.
  const { data, isLoading } = useSalesOrders({ branchId })
  const { data: customers } = useCustomers()

  const customerName = useMemo(() => {
    const byId = new Map((customers ?? []).map((c) => [c.id, c.name]))
    return (id?: string) => (id ? (byId.get(id) ?? '') : 'Khách lẻ')
  }, [customers])

  const columns = useMemo(
    () => createSalesOrdersColumns(customerName),
    [customerName]
  )
  const globalFilterFn = useMemo(
    () =>
      createTextGlobalFilter<SalesOrderDetail>((o) => [
        o.code,
        customerName(o.customerId),
      ]),
    [customerName]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? EMPTY_ROWS,
    columns,
    globalFilterFn,
    initialState: {
      // Server đã sắp mới nhất trước; giữ nguyên làm mặc định.
      sorting: [{ id: 'soldAt', desc: true }],
      pagination: { pageIndex: 0, pageSize: 10 },
      columnVisibility: { priceBookName: false },
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const hasFilter =
    table.getState().columnFilters.length > 0 || !!table.getState().globalFilter

  return (
    <SimpleDataTable
      table={table}
      columnCount={columns.length}
      isLoading={isLoading || !branchId}
      emptyText={
        hasFilter
          ? 'Không tìm thấy hoá đơn nào khớp điều kiện lọc'
          : 'Chưa có hoá đơn nào'
      }
      toolbar={<SalesOrdersToolbar table={table} />}
    />
  )
}
