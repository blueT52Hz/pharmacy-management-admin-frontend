import { type Column, type ColumnDef } from '@tanstack/react-table'
import { DQG_MAPPING_PROBLEM_LABELS, type DqgMappingRow } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTableColumnHeader } from '@/components/data-table'

const header =
  (title: string) =>
  ({ column }: { column: Column<DqgMappingRow, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

/** Thuốc CSDL chưa có quy cách đóng gói: ghép mã không làm dòng gửi được → nút phụ "Chi tiết" (vẫn lưu được mã trong sheet). */
const noPackaging = (r: DqgMappingRow) => r.mappingProblem === 'NO_PACKAGING'

/** `onOpen` mở sheet ghép mã; `canEdit` = false thì nút chỉ để xem ("Xem"); NO_PACKAGING + canEdit thì "Chi tiết". */
export function dqgMappingColumns(
  onOpen: (row: DqgMappingRow) => void,
  canEdit: boolean
): ColumnDef<DqgMappingRow>[] {
  return [
    {
      accessorKey: 'drugCode',
      header: header('Mã thuốc'),
      cell: ({ row }) => <span className='tabular-nums'>{row.original.drugCode}</span>,
      enableHiding: false,
    },
    {
      accessorKey: 'drugName',
      header: header('Tên thuốc'),
      cell: ({ row }) => (
        <div className='flex min-w-40 flex-col whitespace-normal'>
          <span className='font-medium break-words'>{row.original.drugName}</span>
          <span className='text-muted-foreground text-xs'>
            {row.original.genericName} {row.original.strength}
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'registrationNumber',
      header: header('Số đăng ký'),
      cell: ({ row }) => row.original.registrationNumber || '—',
      enableSorting: false,
    },
    {
      id: 'nationalDrugId',
      header: 'Mã quốc gia',
      cell: ({ row }) =>
        row.original.nationalDrugId ? (
          <code className='bg-muted rounded px-1.5 py-0.5 text-xs'>
            {row.original.nationalDrugId}
          </code>
        ) : (
          <Badge variant='outline' className='border-amber-500/60 text-amber-700 dark:text-amber-400'>
            Chưa ghép
          </Badge>
        ),
      enableSorting: false,
    },
    {
      id: 'unitsMapped',
      header: 'Đơn vị đã ghép',
      cell: ({ row }) => {
        const units = row.original.units
        const done = units.filter((u) => u.nationalUnitId).length
        return (
          <div className='flex min-w-40 flex-col whitespace-normal'>
            <span className={done < units.length ? 'text-amber-700 dark:text-amber-400' : ''}>
              {done}/{units.length}
            </span>
            {!row.original.isFullyMapped && row.original.mappingProblem && (
              <span className='text-muted-foreground max-w-64 min-w-48 text-xs break-words whitespace-normal'>
                {DQG_MAPPING_PROBLEM_LABELS[row.original.mappingProblem]}
              </span>
            )}
          </div>
        )
      },
      enableSorting: false,
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <Button
          size='sm'
          variant={
            row.original.isFullyMapped || noPackaging(row.original)
              ? 'outline'
              : 'default'
          }
          onClick={() => onOpen(row.original)}
        >
          {!canEdit
            ? 'Xem'
            : noPackaging(row.original)
              ? 'Chi tiết'
              : row.original.isFullyMapped
              ? 'Sửa'
              : 'Ghép mã'}
        </Button>
      ),
    },
  ]
}
