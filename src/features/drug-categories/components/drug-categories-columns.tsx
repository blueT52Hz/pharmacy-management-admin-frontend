import { type Column, type ColumnDef } from '@tanstack/react-table'
import type { DrugCategory } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useDrugs } from '@/api/hooks/use-drugs'
import { DataTableColumnHeader } from '@/components/data-table'
import { DataTableRowActions } from './data-table-row-actions'

const header =
  (title: string) =>
  ({ column }: { column: Column<DrugCategory, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

function ParentCell({ parentId }: { parentId: string | null }) {
  const { data } = useDrugCategories()
  if (!parentId) return <span>—</span>
  return <span>{data?.find((c) => c.id === parentId)?.name ?? '—'}</span>
}

/**
 * Đếm ở client từ MỘT request danh sách thuốc (react-query gộp các cell cùng
 * key thành một lần gọi) thay vì một request cho mỗi nhóm.
 */
function DrugCountCell({ categoryId }: { categoryId: string }) {
  const { data } = useDrugs({ pageSize: 100 })
  if (!data) return <span>…</span>
  const count = data.items.filter((d) => d.categoryId === categoryId).length
  return <span className='tabular-nums'>{count}</span>
}

export const drugCategoriesColumns: ColumnDef<DrugCategory>[] = [
  {
    accessorKey: 'name',
    header: header('Tên nhóm'),
    cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
    enableHiding: false,
  },
  {
    id: 'parent',
    header: header('Nhóm cha'),
    cell: ({ row }) => <ParentCell parentId={row.original.parentId} />,
    enableSorting: false,
  },
  {
    id: 'drugCount',
    header: header('Số thuốc'),
    cell: ({ row }) => <DrugCountCell categoryId={row.original.id} />,
    enableSorting: false,
  },
  {
    id: 'actions',
    cell: ({ row }) => <DataTableRowActions row={row} />,
  },
]
