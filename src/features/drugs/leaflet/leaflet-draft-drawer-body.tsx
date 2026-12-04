import type { ReactNode } from 'react'
import type { DrugLeafletDraftDetail } from '@/api/contract'
import { leafletDraftFilePath } from '@/api/hooks/use-drug-leaflet-file'
import { Skeleton } from '@/components/ui/skeleton'
import { LeafletOriginalViewer } from './review/leaflet-original-viewer'

/** Khung chờ khi bản nháp chưa tải / chưa điền xong form (giữ bố cục các thẻ của form). */
function LeafletDraftSkeleton() {
  return (
    <div className='min-h-0 flex-1 space-y-4 overflow-hidden px-6 pb-4' aria-busy='true' aria-label='Đang tải bản nháp'>
      <Skeleton className='h-8 w-48' />
      <div className='grid gap-3 sm:grid-cols-2'>
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className='h-8' />)}
      </div>
      <Skeleton className='h-40' />
      <Skeleton className='h-32' />
    </div>
  )
}

/**
 * Thân drawer thuốc điền từ bản nháp: form bên trái (tự cuộn), file gốc tờ HDSD bên phải để đối chiếu. Màn hẹp (dưới
 * lg) file nằm dưới form, giới hạn chiều cao. `children` là phần tử `<form>` đang cuộn của drawer.
 */
export function LeafletDraftDrawerBody({ draft, loading, children }: {
  draft: DrugLeafletDraftDetail | undefined
  loading: boolean
  children: ReactNode
}) {
  return (
    <div className='flex min-h-0 flex-1 flex-col lg:flex-row'>
      {loading ? <LeafletDraftSkeleton /> : children}
      <aside className='max-h-[35svh] shrink-0 overflow-y-auto border-t px-4 py-3 lg:max-h-none lg:w-[440px] lg:border-t-0 lg:border-s'>
        <p className='mb-2 text-sm font-semibold'>File gốc tờ HDSD</p>
        {draft
          ? <LeafletOriginalViewer fileKind={draft.fileKind} files={draft.files} pathOf={(i) => leafletDraftFilePath(draft.id, i)} />
          : <Skeleton className='h-64' />}
      </aside>
    </div>
  )
}
