import { useState } from 'react'
import { FileText } from 'lucide-react'
import { toast } from 'sonner'
import type { DrugLeafletDraftSummary } from '@/api/contract'
import {
  useDiscardDrugLeafletDraft, useDrugLeafletDrafts, useRetryDrugLeafletDraft,
} from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { LeafletDraftRow } from './leaflet-draft-row'
import { leafletErrorMessage } from './leaflet-error-message'
import { useLeafletReadyToast } from './use-leaflet-ready-toast'

/**
 * Nút "Bản nháp từ ảnh (N)" + popover danh sách; cũng là nơi theo dõi PROCESSING -> READY để báo toast.
 * `onOpenDraft`: mở drawer thêm thuốc điền từ bản nháp (màn Danh sách thuốc).
 */
export function LeafletDraftsButton({ onOpenDraft: openDraft }: { onOpenDraft: (draftId: string) => void }) {
  const { data: drafts } = useDrugLeafletDrafts()
  const retry = useRetryDrugLeafletDraft()
  const discard = useDiscardDrugLeafletDraft()
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [discarding, setDiscarding] = useState<DrugLeafletDraftSummary | null>(null)

  useLeafletReadyToast(drafts, openDraft)

  const list = drafts ?? []
  if (list.length === 0) return null

  const confirmDiscard = () => {
    if (!discarding) return
    discard.mutate(discarding.id, {
      onSuccess: () => {
        toast.success('Đã bỏ bản nháp')
        setDiscarding(null)
      },
      onError: (e) => toast.error(leafletErrorMessage(e)),
    })
  }

  return (
    <>
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <Button data-tour='national-drugs-drafts' variant='outline' size='sm'><FileText className='size-4' /> Bản nháp từ ảnh ({list.length})</Button>
        </PopoverTrigger>
        <PopoverContent align='end' className='w-96 max-w-[90vw]'>
          <ul className='divide-y max-h-96 overflow-y-auto'>
            {list.map((d) => (
              <LeafletDraftRow
                key={d.id}
                draft={d}
                retrying={retry.isPending}
                onOpen={() => {
                  setPopoverOpen(false)
                  openDraft(d.id)
                }}
                onRetry={() => retry.mutate(d.id, { onError: (e) => toast.error(leafletErrorMessage(e)) })}
                onDiscard={() => setDiscarding(d)}
              />
            ))}
          </ul>
        </PopoverContent>
      </Popover>
      <ConfirmDialog
        destructive
        open={discarding !== null}
        onOpenChange={(o) => !o && setDiscarding(null)}
        handleConfirm={confirmDiscard}
        isLoading={discard.isPending}
        className='max-w-md'
        title='Bỏ bản nháp này?'
        desc='Bản nháp sẽ biến mất khỏi danh sách và không thể khôi phục. Mọi người dùng chung bản nháp đều không còn thấy.'
        confirmText='Bỏ'
      />
    </>
  )
}
