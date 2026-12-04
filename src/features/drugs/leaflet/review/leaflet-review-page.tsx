import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { useDrugLeafletDraft, useRetryDrugLeafletDraft } from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { getApiError } from '@/lib/get-api-error'
import { leafletErrorMessage } from '../leaflet-error-message'
import { LeafletReadStatus } from '../leaflet-read-status'
import { LeafletReviewWorkspace } from './leaflet-review-workspace'

type Props = {
  draftId: string
  /** Duyệt xong (field đã trích, hoặc người dùng chọn điền tay): mở form thuốc điền từ bản nháp. */
  onContinueToForm: (draftId: string) => void
  onBack: () => void
}

/** Màn đối chiếu và duyệt một bản nháp tờ HDSD. */
export function LeafletReviewPage({ draftId, onContinueToForm, onBack }: Props) {
  const query = useDrugLeafletDraft(draftId)
  const retry = useRetryDrugLeafletDraft()
  const draft = query.data
  // Đã đóng (người khác lưu / bỏ) thì không giữ màn sửa của dữ liệu cũ.
  const closed = getApiError(query.error)?.code === 'DRUG_LEAFLET_DRAFT_CLOSED'
  const reload = async () => (await query.refetch()).data

  const content = () => {
    if (closed) return <p role='alert' className='text-sm'>Bản nháp đã được lưu hoặc đã bỏ.</p>
    // Chờ bản mới nhất: dựng ô sửa từ cache cũ thì lần lưu đầu sẽ báo trùng `revision`.
    if (!draft || !query.isFetchedAfterMount) {
      if (query.isError) {
        return <p role='alert' className='text-destructive text-sm'>{leafletErrorMessage(query.error)}</p>
      }
      return <Skeleton className='h-96' />
    }
    if (draft.status === 'PROCESSING' || draft.status === 'FAILED') {
      return (
        <div className='max-w-xl space-y-3'>
          <LeafletReadStatus failed={draft.status === 'FAILED'} error={draft.error} />
          {draft.status === 'FAILED' && (
            <Button
              disabled={retry.isPending}
              onClick={() => retry.mutate(draftId, { onError: (e) => toast.error(leafletErrorMessage(e)) })}
            >
              Thử lại
            </Button>
          )}
        </div>
      )
    }
    return <LeafletReviewWorkspace draft={draft} reload={reload} onContinueToForm={onContinueToForm} />
  }

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main fixed className='gap-3 py-4'>
        <div className='flex items-center gap-3'>
          <Button variant='ghost' size='icon' aria-label='Về Danh sách thuốc' onClick={onBack}>
            <ArrowLeft className='size-4' />
          </Button>
          <div className='min-w-0'>
            <h2 className='text-xl font-bold tracking-tight'>Đối chiếu tờ HDSD</h2>
            {draft?.targetDrug && (
              <p className='text-muted-foreground truncate text-sm'>
                Thuốc <span className='text-foreground font-medium'>{draft.targetDrug.name}</span>
                {draft.targetDrug.registrationNumber ? ` (${draft.targetDrug.registrationNumber})` : ''}
              </p>
            )}
          </div>
        </div>
        {content()}
      </Main>
    </>
  )
}
