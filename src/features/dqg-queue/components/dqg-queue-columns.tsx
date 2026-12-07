import { type ColumnDef } from '@tanstack/react-table'
import { DQG_DOC_TYPE_LABELS, type DqgTransaction } from '@/api/contract'
import { DqgDocLink } from '@/components/dqg-doc-link'
import { DqgCopyCode } from '@/components/dqg-copy-code'
import { DqgTxActions } from '@/components/dqg-tx-actions'
import { DqgTxStatusBadge } from '@/components/dqg-tx-status-badge'
import { Checkbox } from '@/components/ui/checkbox'
import { formatDateTime } from '@/lib/format-display'

// Giữ re-export cho các file đang import tên cũ từ đây.
export { formatDateTime }

/** Phiếu gửi được (chọn để Gửi đã chọn). */
export const isSendable = (tx: DqgTransaction) =>
  tx.status === 'not_sent' || tx.status === 'rejected' || tx.status === 'error'

export function dqgQueueColumns(
  onViewDetail: (tx: DqgTransaction) => void,
  /** Có = hiện cột checkbox chọn nhiều (người có `dqg:send`). */
  selectable = false
): ColumnDef<DqgTransaction>[] {
  const selectColumn: ColumnDef<DqgTransaction> = {
    id: 'select',
    header: ({ table }) => {
      const rows = table.getRowModel().rows.filter((r) => r.getCanSelect())
      const all = rows.length > 0 && rows.every((r) => r.getIsSelected())
      const some = rows.some((r) => r.getIsSelected())
      return (
        <Checkbox
          aria-label='Chọn tất cả phiếu gửi được'
          checked={all || (some && 'indeterminate')}
          disabled={rows.length === 0}
          onCheckedChange={(v) => rows.forEach((r) => r.toggleSelected(!!v))}
        />
      )
    },
    cell: ({ row }) => (
      <Checkbox
        aria-label={`Chọn ${row.original.docCode}`}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(v) => row.toggleSelected(!!v)}
      />
    ),
  }
  return [
    ...(selectable ? [selectColumn] : []),
    {
      accessorKey: 'docType',
      header: 'Loại chứng từ',
      cell: ({ row }) => DQG_DOC_TYPE_LABELS[row.original.docType],
    },
    {
      accessorKey: 'branchName',
      header: 'Chi nhánh',
      cell: ({ row }) => row.original.branchName ?? '-',
    },
    {
      accessorKey: 'docCode',
      header: 'Mã chứng từ',
      cell: ({ row }) => <DqgDocLink tx={row.original} />,
    },
    {
      accessorKey: 'transactionId',
      header: 'Mã giao dịch',
      cell: ({ row }) => <DqgCopyCode value={row.original.transactionId} />,
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => <DqgTxStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'sentAt',
      header: 'Thời điểm gửi',
      cell: ({ row }) =>
        row.original.sentAt ? (
          <span className='whitespace-nowrap'>{formatDateTime(row.original.sentAt)}</span>
        ) : (
          '-'
        ),
    },
    {
      id: 'actions',
      header: () => <span className='sr-only'>Thao tác</span>,
      meta: { className: 'w-72 text-right' },
      cell: ({ row }) => (
        <DqgTxActions aligned tx={row.original} onViewDetail={() => onViewDetail(row.original)} />
      ),
    },
  ]
}
