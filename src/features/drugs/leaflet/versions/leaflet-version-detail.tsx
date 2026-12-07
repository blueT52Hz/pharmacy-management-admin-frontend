import { useNavigate } from '@tanstack/react-router'
import { FilePen } from 'lucide-react'
import { toast } from 'sonner'
import { LEAFLET_ERROR_TAG_LABELS, LEAFLET_METHOD_LABELS } from '@/api/contract'
import { leafletVersionFilePath, useLeafletVersion, useReviseLeafletVersion } from '@/api/hooks/use-drug-leaflet-versions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useCan } from '@/hooks/use-can'
import { formatDateTime } from '@/lib/format-display'
import { leafletErrorMessage } from '../leaflet-error-message'
import { LeafletOriginalViewer } from '../review/leaflet-original-viewer'

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

/** Chi tiết một version: thông tin duyệt, đánh giá, file gốc và text đã duyệt. */
export function LeafletVersionDetailPanel({ versionId }: { versionId: string }) {
  const { data: version, isError } = useLeafletVersion(versionId)
  const revise = useReviseLeafletVersion()
  const navigate = useNavigate()
  const canCreate = useCan('product:create')
  if (isError) return <p role='alert' className='text-destructive text-sm'>Không tải được phiên bản này.</p>
  if (!version) return <Skeleton className='h-96' />
  const textOnly = version.fileKind === 'TEXT'

  const startRevision = () =>
    revise.mutate(version.id, {
      onSuccess: (draft) => void navigate({ to: '/drug-catalog/leaflet/$draftId', params: { draftId: draft.id } }),
      onError: (e) => toast.error(leafletErrorMessage(e)),
    })

  return (
    <div className='min-w-0 space-y-3'>
      <div className='flex flex-wrap items-start justify-between gap-2'>
        <div className='text-sm'>
          <p className='font-medium'>
            Phiên bản {version.version} - duyệt bởi {version.approvedBy.name} lúc {formatDateTime(version.approvedAt)}
          </p>
          <p className='text-muted-foreground'>
            {version.method ? LEAFLET_METHOD_LABELS[version.method] : 'Không rõ cách trích'}
            {version.engine ? ` (${version.engine})` : ''}
            {version.rating !== null && <> - {version.rating} sao</>}
            {/* Bản dán text hoặc nhập từ file không có bản máy đọc: bỏ chỉ số so chuỗi (luôn 100%, vô nghĩa). */}
            {!textOnly && version.textMetrics && (
              <>
                {' '}- độ giống bản máy đọc {percent(version.textMetrics.similarity)}, CER{' '}
                {percent(version.textMetrics.cer)}, WER {percent(version.textMetrics.wer)}
              </>
            )}
          </p>
          {version.importSource && <p className='text-muted-foreground'>Nguồn: {version.importSource}</p>}
        </div>
        {version.isLatest && canCreate && (
          <Button size='sm' variant='outline' disabled={revise.isPending} onClick={startRevision}>
            <FilePen className='size-4' /> Sửa và duyệt lại
          </Button>
        )}
      </div>
      {version.errorTags.length > 0 && (
        <div className='flex flex-wrap gap-1.5'>
          {version.errorTags.map((tag) => <Badge key={tag} variant='outline'>{LEAFLET_ERROR_TAG_LABELS[tag]}</Badge>)}
        </div>
      )}
      {version.note && <p className='text-sm'>Ghi chú: {version.note}</p>}
      <div className={textOnly ? 'grid gap-3' : 'grid gap-3 lg:grid-cols-2'}>
        {!textOnly && (
          <div className='min-w-0'>
            <LeafletOriginalViewer
              fileKind={version.fileKind}
              files={version.files}
              pathOf={(i) => leafletVersionFilePath(version.id, i)}
            />
          </div>
        )}
        <div className='bg-muted/30 max-h-[70svh] min-w-0 overflow-y-auto rounded-md border p-3 text-sm break-words whitespace-pre-wrap'>
          {version.approvedText}
        </div>
      </div>
    </div>
  )
}
