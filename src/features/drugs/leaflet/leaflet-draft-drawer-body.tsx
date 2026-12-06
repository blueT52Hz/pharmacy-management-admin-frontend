import type { ReactNode } from 'react'
import type { DrugLeafletDraftDetail } from '@/api/contract'
import { Skeleton } from '@/components/ui/skeleton'
import { LeafletPane, LeafletSourcePane } from './review/leaflet-pane'
import { LeafletResizableSplit } from './review/leaflet-resizable-split'

/** Khung chờ khi bản nháp chưa tải / chưa điền xong form (giữ bố cục các thẻ của form). */
function LeafletDraftSkeleton() {
  return (
    <div className='min-h-0 flex-1 space-y-4 overflow-hidden px-4 pb-4' aria-busy='true' aria-label='Đang tải bản nháp'>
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
 * Thân drawer thuốc điền từ bản nháp, cùng bố cục với màn đối chiếu: file gốc bên trái, form bên phải (tự cuộn), chia
 * bằng thanh kéo được. Màn hẹp (dưới lg) xếp dọc. `children` là phần tử `<form>` đang cuộn của drawer.
 */
export function LeafletDraftDrawerBody({ draft, loading, children }: {
  draft: DrugLeafletDraftDetail | undefined
  loading: boolean
  children: ReactNode
}) {
  const infoPane = (
    <LeafletPane label='Thông tin thuốc' header={<h3 className='text-sm font-medium'>Thông tin điền vào form</h3>}>
      <div className='flex min-h-0 flex-1 flex-col pt-3'>{loading ? <LeafletDraftSkeleton /> : children}</div>
    </LeafletPane>
  )
  return (
    <div className='relative min-h-0 flex-1 overflow-y-auto px-6 pb-4'>
      {draft?.fileKind === 'TEXT' ? (
        // Bản nháp dán text không có file gốc: chỉ còn khung thông tin thuốc.
        <div className='flex h-[70svh] lg:h-full lg:min-h-96'>{infoPane}</div>
      ) : (
        <LeafletResizableSplit
          label='Chỉnh độ rộng khung file gốc và khung thông tin thuốc'
          defaultRatio={0.4}
          className='gap-4 lg:h-full lg:min-h-96 lg:gap-0'
          paneClassName='h-[70svh] lg:h-auto'
          dividerClassName='w-4'
          start={<LeafletSourcePane draft={draft} />}
          end={infoPane}
        />
      )}
    </div>
  )
}
