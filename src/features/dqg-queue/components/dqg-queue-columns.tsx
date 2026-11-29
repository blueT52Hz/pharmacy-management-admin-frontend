import { type ColumnDef } from '@tanstack/react-table'
import { DQG_DOC_TYPE_LABELS, type DqgTransaction } from '@/api/contract'
import { DqgCopyCode } from '@/components/dqg-copy-code'
import { DqgTxActions } from '@/components/dqg-tx-actions'
import { DqgTxStatusBadge } from '@/components/dqg-tx-status-badge'

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

export function dqgQueueColumns(
  onViewDetail: (tx: DqgTransaction) => void
): ColumnDef<DqgTransaction>[] {
  return [
    {
      accessorKey: 'docType',
      header: 'Loại chứng từ',
      cell: ({ row }) => DQG_DOC_TYPE_LABELS[row.original.docType],
    },
    {
      accessorKey: 'branchName',
      header: 'Chi nhánh',
      cell: ({ row }) => row.original.branchName ?? '—',
    },
    {
      accessorKey: 'docCode',
      header: 'Mã chứng từ',
      cell: ({ row }) => <span className='font-medium'>{row.original.docCode}</span>,
    },
    {
      accessorKey: 'transactionId',
      header: 'Mã giao dịch DQG',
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
          '—'
        ),
    },
    {
      accessorKey: 'checkCount',
      header: 'Số lần tra',
      cell: ({ row }) => <span className='tabular-nums'>{row.original.checkCount}</span>,
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <DqgTxActions tx={row.original} onViewDetail={() => onViewDetail(row.original)} />
      ),
    },
  ]
}
