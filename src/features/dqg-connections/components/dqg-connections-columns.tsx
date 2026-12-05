import { Link } from '@tanstack/react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { DQG_CONNECTION_TYPE_LABELS, type DqgBranchConnection } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatDateTime } from '@/features/dqg-queue/components/dqg-queue-columns'
import { DqgConnectionStatusBadge } from './dqg-connection-status-badge'

export type DqgConnectionsColumnsActions = {
  /** Chỉ Quản trị toàn hệ thống: false thì ẩn cột Thao tác. */
  canManage: boolean
  /** Chưa có tài khoản chuỗi: khoá nút Kết nối, kèm gợi ý. */
  chainAccountMissing: boolean
  onConnect: (row: DqgBranchConnection) => void
  onEdit: (row: DqgBranchConnection) => void
  onDisconnect: (row: DqgBranchConnection) => void
}

/** Cột theo KiotViet: Chi nhánh | Tài khoản | Loại | Trạng thái | Ghi chú | Thao tác. */
export function dqgConnectionsColumns(
  a: DqgConnectionsColumnsActions
): ColumnDef<DqgBranchConnection>[] {
  const columns: ColumnDef<DqgBranchConnection>[] = [
    { accessorKey: 'branchName', header: 'Chi nhánh' },
    {
      id: 'account',
      header: 'Tài khoản cơ sở dược',
      cell: ({ row: { original: r } }) =>
        r.usernameMasked ? (
          <div className='space-y-0.5'>
            <div className='font-mono'>{r.usernameMasked}</div>
            <div className='text-muted-foreground text-xs'>
              GCN: {r.practiceLicenseCode ?? '-'}
              {r.storeId ? ` · Mã CN: ${r.storeId}` : ''}
            </div>
          </div>
        ) : (
          <span className='text-muted-foreground'>-</span>
        ),
    },
    {
      id: 'type',
      header: 'Loại kết nối',
      cell: ({ row }) =>
        row.original.connectionType
          ? DQG_CONNECTION_TYPE_LABELS[row.original.connectionType]
          : '-',
    },
    {
      id: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => <DqgConnectionStatusBadge status={row.original.status} />,
    },
    {
      id: 'note',
      header: 'Ghi chú',
      cell: ({ row: { original: r } }) => (
        <div className='max-w-72 min-w-40 space-y-0.5 whitespace-normal'>
          {r.lastError && (
            <p className='text-destructive line-clamp-3 text-xs break-words' title={r.lastError}>
              {r.lastError}
            </p>
          )}
          {r.errorCount > 0 ? (
            <Link
              to='/dqg-queue'
              search={{ branchId: r.branchId }}
              className='text-destructive text-sm underline-offset-4 hover:underline'
            >
              {r.errorCount} giao dịch lỗi →
            </Link>
          ) : r.connectedAt ? (
            <span className='text-muted-foreground text-sm'>
              Kết nối lúc {formatDateTime(r.connectedAt)}
            </span>
          ) : null}
        </div>
      ),
    },
  ]
  if (!a.canManage) return columns
  return [
    ...columns,
    {
      id: 'actions',
      header: 'Thao tác',
      cell: ({ row: { original: r } }) => {
        if (r.status === 'not_connected') {
          if (a.chainAccountMissing) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {/* span nhận hover khi nút disabled (nút disabled không bắn sự kiện chuột). */}
                  <span className='inline-block'>
                    <Button size='sm' disabled>
                      Kết nối
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Nhập tài khoản ở Cài đặt trước</TooltipContent>
              </Tooltip>
            )
          }
          return (
            <Button size='sm' onClick={() => a.onConnect(r)}>
              Kết nối
            </Button>
          )
        }
        return (
          <div className='flex gap-1'>
            <Button size='sm' variant='ghost' onClick={() => a.onEdit(r)}>
              Sửa thiết lập
            </Button>
            <Button
              size='sm'
              variant='ghost'
              className='text-destructive'
              onClick={() => a.onDisconnect(r)}
            >
              Huỷ kết nối
            </Button>
          </div>
        )
      },
    },
  ]
}
