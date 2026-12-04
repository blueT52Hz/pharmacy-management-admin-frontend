import type { ReactNode } from 'react'
import { LEAFLET_METHOD_LABELS, type DrugLeafletDraftDetail } from '@/api/contract'
import { leafletDraftFilePath } from '@/api/hooks/use-drug-leaflet-file'
import { Skeleton } from '@/components/ui/skeleton'
import { LeafletSourcePanel } from './leaflet-source-panel'

/** Khung có viền của màn đối chiếu và form thuốc điền từ tờ HDSD; `children` tự chia chiều cao còn lại. */
export function LeafletPane({ label, header, children }: { label: string; header?: ReactNode; children: ReactNode }) {
  return (
    <section className='bg-card flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border' aria-label={label}>
      {header && <div className='flex h-13 shrink-0 items-center justify-between gap-3 border-b px-3'>{header}</div>}
      {children}
    </section>
  )
}

/** Khung "File gốc" của một bản nháp: danh sách file và khung xem; chưa tải xong bản nháp thì hiện khung chờ. */
export function LeafletSourcePane({ draft }: { draft: DrugLeafletDraftDetail | undefined }) {
  const method = draft?.method ? LEAFLET_METHOD_LABELS[draft.method] : null
  return (
    <LeafletPane
      label='File gốc'
      header={
        <>
          <h3 className='shrink-0 text-sm font-medium'>File gốc{draft ? ` (${draft.files.length})` : ''}</h3>
          {method && (
            <p className='text-muted-foreground truncate text-xs'>
              {method}{draft?.engine ? ` (${draft.engine})` : ''}
            </p>
          )}
        </>
      }
    >
      <div className='min-h-0 flex-1'>
        {draft ? (
          <LeafletSourcePanel
            fileKind={draft.fileKind}
            files={draft.files}
            pathOf={(index) => leafletDraftFilePath(draft.id, index)}
          />
        ) : (
          <Skeleton className='m-3 h-64' />
        )}
      </div>
    </LeafletPane>
  )
}
