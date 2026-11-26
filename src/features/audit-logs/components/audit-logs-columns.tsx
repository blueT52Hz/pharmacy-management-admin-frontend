import { createContext, useContext } from 'react'
import { type ColumnDef } from '@tanstack/react-table'
import { AUDIT_ACTION_LABELS, type AuditLog } from '@/api/contract'
import { AUDIT_SEVERITY_BADGE_CLASS, AUDIT_SEVERITY_LABELS } from '@/api/adapters/be-audit-events'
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

/** Map id → tên chi nhánh do bảng BE cấp (null = tự tra bằng hook). */
export const BranchNamesContext = createContext<ReadonlyMap<string, string> | null>(null)

/** Bản ghi danh mục (thuốc, nhà cung cấp...) không gắn chi nhánh = toàn hệ thống. */
function BranchCell({ log }: { log: AuditLog }) {
  const names = useContext(BranchNamesContext)
  // Bảng BE cấp sẵn map tên (tra 1 lần); bảng mock không có → tự tra qua hook.
  return names ? <BranchLabel log={log} names={names} /> : <BranchCellWithHook log={log} />
}

function BranchCellWithHook({ log }: { log: AuditLog }) {
  const { data } = useBranches()
  const names = new Map((data ?? []).map((b) => [b.id, b.name]))
  return <BranchLabel log={log} names={names} />
}

function BranchLabel({ log, names }: { log: AuditLog; names: ReadonlyMap<string, string> }) {
  const { branchId } = log
  // Audit v2.1: `branch` null khi dòng thuộc nhiều chi nhánh (vd điều chuyển) hoặc toàn chuỗi.
  const many = log.be?.branchIds.length ?? 0
  if (!branchId && many > 1) return <span className='text-muted-foreground'>Nhiều chi nhánh ({many})</span>
  if (!branchId) return <span className='text-muted-foreground'>Toàn hệ thống</span>
  // Chế độ BE: tên chi nhánh đi kèm bản ghi (PM không tải được chi nhánh khác).
  return <span>{log.be?.branchName ?? names.get(branchId) ?? branchId}</span>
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
    cell: ({ row }) => {
      // Audit v2.1: mức ≥ 1 (đáng chú ý / cần soát) hiện thêm huy hiệu để quản lý lướt bảng là thấy.
      const severity = row.original.be?.severity
      return (
        <div className='flex flex-col items-start gap-1'>
          <Badge variant='outline' className={cn(AUDIT_ACTION_BADGE_CLASS[row.original.action])}>
            {AUDIT_ACTION_LABELS[row.original.action]}
          </Badge>
          {severity != null && severity > 0 && (
            <Badge variant='outline' className={cn('text-[11px]', AUDIT_SEVERITY_BADGE_CLASS[severity])}>
              {AUDIT_SEVERITY_LABELS[severity]}
            </Badge>
          )}
        </div>
      )
    },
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
  { accessorKey: 'summary', header: 'Thay đổi', meta: { className: 'min-w-64 whitespace-normal' } },
  {
    // id 'branchId' để bộ lọc chi nhánh trên toolbar gắn vào cột này.
    id: 'branchId',
    accessorKey: 'branchId',
    header: 'Chi nhánh',
    cell: ({ row }) => <BranchCell log={row.original} />,
  },
]
