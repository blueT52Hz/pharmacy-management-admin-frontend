import { FileImage, FileText } from 'lucide-react'
import type { DrugLeafletDraftSummary, DrugLeafletStatus } from '@/api/contract'
import { leafletDraftFilePath, useLeafletFile } from '@/api/hooks/use-drug-leaflet-file'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format-display'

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

/** Một dòng bản nháp: ảnh đầu (hoặc biểu tượng tài liệu), giờ tạo, người tạo, trạng thái và nút thao tác. */
export function LeafletDraftRow({ draft, onOpen, onRetry, onDiscard, retrying }: Props) {
  const isImages = draft.fileKind === 'IMAGES'
  const image = useLeafletFile(isImages ? leafletDraftFilePath(draft.id, 0) : null)
  const Icon = isImages ? FileImage : FileText
  return (
    <li className='flex items-start gap-3 py-3'>
      {image.url ? (
        <img src={image.url} alt='Ảnh đầu tờ HDSD' className='size-12 shrink-0 rounded border object-cover' />
      ) : (
        <div className='bg-muted flex size-12 shrink-0 items-center justify-center rounded border'>
          <Icon className='text-muted-foreground size-5' />
        </div>
      )}
      <div className='min-w-0 flex-1 space-y-1'>
        <div className='flex items-center gap-2'>
          <Badge variant={STATUS_VARIANT[draft.status]}>{STATUS_LABEL[draft.status]}</Badge>
          <span className='text-muted-foreground text-xs'>{isImages ? `${draft.imageCount} ảnh` : draft.fileKind}</span>
        </div>
        <p className='text-muted-foreground text-xs'>
          {formatDateTime(draft.createdAt)} - {draft.createdBy.name}
        </p>
        {draft.status === 'FAILED' && draft.error && <p className='text-destructive text-xs'>{draft.error}</p>}
        <div className='flex gap-2 pt-1'>
          {(draft.status === 'READY' || draft.status === 'APPROVED') && <Button size='sm' onClick={onOpen}>Mở</Button>}
          {draft.status === 'FAILED' && (
            <Button size='sm' variant='outline' disabled={retrying} onClick={onRetry}>Thử lại</Button>
          )}
          <Button size='sm' variant='ghost' onClick={onDiscard}>Bỏ</Button>
        </div>
      </div>
    </li>
  )
}
