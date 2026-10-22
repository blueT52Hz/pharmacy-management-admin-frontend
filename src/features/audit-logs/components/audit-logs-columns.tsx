import { type ColumnDef } from '@tanstack/react-table'
import { AUDIT_ACTION_LABELS, type AuditLog } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { cn } from '@/lib/utils'
import { BeMissing } from '@/components/be-missing'
import { Badge } from '@/components/ui/badge'
import { AUDIT_ACTION_BADGE_CLASS, entityTypeLabel } from '../data/audit-labels'

/** 2026-10-02T08:05:00Z -> 02/10/2026 15:05 theo giờ địa phương. */
const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

/** Bản ghi danh mục (thuốc, nhà cung cấp...) không gắn chi nhánh = toàn hệ thống. */
function BranchCell({ log }: { log: AuditLog }) {
  const { data } = useBranches()
  const { branchId } = log
  if (!branchId) return <span className='text-muted-foreground'>Toàn hệ thống</span>
  // Chế độ BE: tên chi nhánh đi kèm bản ghi (PM không tải được chi nhánh khác).
  return <span>{log.be?.branchName ?? data?.find((b) => b.id === branchId)?.name ?? branchId}</span>
}

export const auditLogsColumns: ColumnDef<AuditLog>[] = [
  {
    accessorKey: 'at',
    header: 'Thời điểm',
    cell: ({ row }) => (
      <span className='whitespace-nowrap'>{formatDateTime(row.original.at)}</span>
    ),
  },
  { accessorKey: 'actorName', header: 'Người thực hiện' },
  {
    accessorKey: 'action',
    header: 'Hành động',
    cell: ({ row }) => (
      <Badge
        variant='outline'
        className={cn(AUDIT_ACTION_BADGE_CLASS[row.original.action])}
      >
        {AUDIT_ACTION_LABELS[row.original.action]}
      </Badge>
    ),
  },
  {
    accessorKey: 'entityLabel',
    header: 'Đối tượng',
    cell: ({ row }) => (
      <div>
        {/* BE không lưu tên/mã trong log cũ: hiện 8 ký tự id, đỏ gạch ngang. */}
        <div>
          {row.original.entityLabel || (
            <BeMissing className='font-mono'>
              <span title='BE nhật ký không lưu tên/mã đối tượng'>{row.original.entityId.slice(0, 8)}</span>
            </BeMissing>
          )}
        </div>
        <div className='text-muted-foreground text-xs'>
          {entityTypeLabel(row.original.entityType)}
        </div>
      </div>
    ),
  },
  { accessorKey: 'summary', header: 'Thay đổi' },
  {
    // id 'branchId' để bộ lọc chi nhánh trên toolbar gắn vào cột này.
    id: 'branchId',
    accessorKey: 'branchId',
    header: 'Chi nhánh',
    cell: ({ row }) => <BranchCell log={row.original} />,
  },
]
