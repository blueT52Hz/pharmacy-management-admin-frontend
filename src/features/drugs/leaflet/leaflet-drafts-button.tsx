import { useState } from 'react'
import { FileText } from 'lucide-react'
import { toast } from 'sonner'
import type { DrugLeafletDraftSummary } from '@/api/contract'
import {
  useDiscardDrugLeafletDraft, useDrugLeafletDrafts, useRetryDrugLeafletDraft,
} from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { LeafletDraftRow } from './leaflet-draft-row'
import { leafletErrorMessage } from './leaflet-error-message'
import { useLeafletReadyToast } from './use-leaflet-ready-toast'

type Props = {
  onOpenDraft: (draftId: string) => void
  /** Điều khiển từ ngoài (vd mở danh sách sau khi nhập hàng loạt); bỏ trống thì tự giữ trạng thái mở. */
  listOpen?: boolean
  onListOpenChange?: (open: boolean) => void
}

/**
 * Nút "Bản nháp HDSD (N)" + modal bảng danh sách; cũng là nơi theo dõi PROCESSING -> READY để báo toast.
 * `onOpenDraft`: sang màn đối chiếu của bản nháp.
 */
export function LeafletDraftsButton({ onOpenDraft: openDraft, listOpen: controlledOpen, onListOpenChange }: Props) {
  const { data: drafts } = useDrugLeafletDrafts()
  const retry = useRetryDrugLeafletDraft()
  const discard = useDiscardDrugLeafletDraft()
  const [ownOpen, setOwnOpen] = useState(false)
  const listOpen = controlledOpen ?? ownOpen
  const setListOpen = onListOpenChange ?? setOwnOpen
  const [discarding, setDiscarding] = useState<DrugLeafletDraftSummary | null>(null)

  useLeafletReadyToast(drafts, openDraft)

  const list = drafts ?? []
  // Bỏ bản nháp cuối khi modal đang mở: giữ modal (hiện bảng trống) đến khi người dùng đóng.
  if (list.length === 0 && !listOpen) return null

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
      <Dialog open={listOpen} onOpenChange={setListOpen}>
        <DialogTrigger asChild>
          <Button data-tour='national-drugs-drafts' variant='outline' size='sm'><FileText className='size-4' /> Bản nháp HDSD ({list.length})</Button>
        </DialogTrigger>
        <DialogContent className={`${SCROLL_DIALOG_CONTENT} rounded-xl sm:max-w-5xl`}>
          <DialogHeader className='px-6 pt-5 pb-3 text-start'>
            <DialogTitle>Bản nháp HDSD ({list.length})</DialogTitle>
            <DialogDescription className='sr-only'>Danh sách tờ hướng dẫn sử dụng đang xử lý.</DialogDescription>
          </DialogHeader>
          <div className={`${SCROLL_BODY} px-6 pb-5`}>
            <div className='overflow-hidden rounded-md border'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tài liệu</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Người tạo</TableHead>
                    <TableHead>Thời gian tạo</TableHead>
                    <TableHead className='text-end'>Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className='text-muted-foreground h-20 text-center'>
                        Không còn bản nháp nào.
                      </TableCell>
                    </TableRow>
                  )}
                  {list.map((d) => (
                    <LeafletDraftRow
                      key={d.id}
                      draft={d}
                      retrying={retry.isPending}
                      onOpen={() => {
                        setListOpen(false)
                        openDraft(d.id)
                      }}
                      onRetry={() => retry.mutate(d.id, { onError: (e) => toast.error(leafletErrorMessage(e)) })}
                      onDiscard={() => setDiscarding(d)}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>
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
