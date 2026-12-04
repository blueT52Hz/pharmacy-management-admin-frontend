import type { DrugLeafletDraftSummary, DrugLeafletStatus } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TableCell, TableRow } from '@/components/ui/table'
import { formatDateTime } from '@/lib/format-display'
import { LeafletDraftFilesCell } from './leaflet-draft-files-cell'

const STATUS_LABEL: Record<DrugLeafletStatus, string> = {
  PROCESSING: 'Đang đọc',
  READY: 'Chờ đối chiếu',
  APPROVED: 'Đã duyệt, chờ lưu thuốc',
  FAILED: 'Lỗi',
}
const STATUS_VARIANT: Record<DrugLeafletStatus, 'secondary' | 'default' | 'outline' | 'destructive'> = {
  PROCESSING: 'secondary',
  READY: 'default',
  APPROVED: 'outline',
  FAILED: 'destructive',
}

type Props = {
  draft: DrugLeafletDraftSummary
  onOpen: () => void
  onRetry: () => void
  onDiscard: () => void
  retrying?: boolean
}

/** Một dòng bảng bản nháp: các file đã tải, trạng thái, người tạo, giờ tạo và nút thao tác. */
export function LeafletDraftRow({ draft, onOpen, onRetry, onDiscard, retrying }: Props) {
  return (
    <TableRow>
      <TableCell>
        <LeafletDraftFilesCell draft={draft} />
      </TableCell>
      <TableCell className='min-w-48 whitespace-normal'>
        <Badge variant={STATUS_VARIANT[draft.status]}>{STATUS_LABEL[draft.status]}</Badge>
        {draft.status === 'FAILED' && draft.error && (
          <p className='text-destructive mt-1 text-xs break-words'>{draft.error}</p>
        )}
      </TableCell>
      <TableCell className='max-w-48 break-words whitespace-normal'>{draft.createdBy.name}</TableCell>
      <TableCell className='tabular-nums'>{formatDateTime(draft.createdAt)}</TableCell>
      <TableCell>
        <div className='flex justify-end gap-2'>
          {(draft.status === 'READY' || draft.status === 'APPROVED') && <Button size='sm' onClick={onOpen}>Mở</Button>}
          {draft.status === 'FAILED' && (
            <Button size='sm' variant='outline' disabled={retrying} onClick={onRetry}>Thử lại</Button>
          )}
          <Button size='sm' variant='ghost' onClick={onDiscard}>Bỏ</Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
