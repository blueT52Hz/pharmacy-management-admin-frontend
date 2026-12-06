import { useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import type { LeafletImportResult } from '@/api/contract'
import { useImportDrugLeafletDrafts, useLeafletUploadLimits } from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { leafletErrorMessage } from '../leaflet-error-message'
import { LeafletUploadLimitsStatus } from '../leaflet-upload-limits-status'
import { LeafletImportResultView } from './leaflet-import-result'
import { LeafletImportTab } from './leaflet-import-tab'
import type { ImportTab } from './plan-leaflet-import'
import { useLeafletImportPlan } from './use-leaflet-import-plan'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** "Xem bản nháp": mở danh sách bản nháp HDSD. */
  onViewDrafts: () => void
}

/** Nhập danh sách HDSD: 2 tab (ảnh trong ZIP, PDF/DOCX), xem trước trước khi gửi, rồi bảng kết quả theo từng thuốc. */
export function LeafletImportDialog({ open, onOpenChange, onViewDrafts }: Props) {
  const [tab, setTab] = useState<ImportTab>('images')
  // Mỗi tab giữ danh sách riêng: chuyển tab không làm mất danh sách của tab kia.
  const [filesByTab, setFilesByTab] = useState<Record<ImportTab, File[]>>({ images: [], documents: [] })
  const files = filesByTab[tab]
  const [result, setResult] = useState<LeafletImportResult | null>(null)
  const importDrafts = useImportDrugLeafletDrafts()

  const limitsQuery = useLeafletUploadLimits(open && result === null)
  const limits = limitsQuery.data
  const { plan, reading, error } = useLeafletImportPlan(files, tab, limits)
  // Không gửi theo giới hạn cũ trong cache khi đang làm mới hoặc làm mới lỗi.
  const limitsReady = !limitsQuery.isFetching && !limitsQuery.isError
  const canSubmit = limitsReady && !!plan && plan.blockers.length === 0 && !error && !importDrafts.isPending

  const reset = () => {
    setFilesByTab({ images: [], documents: [] })
    setResult(null)
  }

  const handleClose = (next: boolean) => {
    // Đang gửi thì không cho đóng, tránh mất kết quả.
    if (!next && importDrafts.isPending) return
    onOpenChange(next)
    if (!next) reset()
  }

  const submit = () => {
    importDrafts.mutate(files, {
      onSuccess: setResult,
      onError: (e) => {
        toast.error(leafletErrorMessage(e))
        // Admin có thể vừa đổi giới hạn: lấy lại để xem trước báo đúng.
        void limitsQuery.refetch()
      },
    })
  }

  const viewDrafts = () => {
    onOpenChange(false)
    reset()
    onViewDrafts()
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${SCROLL_DIALOG_CONTENT} sm:max-w-2xl`}>
        <DialogHeader className='px-6 pt-5 pb-3 text-start'>
          <DialogTitle>Nhập danh sách HDSD</DialogTitle>
          <DialogDescription>
            Mỗi thuốc tạo thành 1 bản nháp chưa gắn thuốc. Đọc chữ xong bạn đối chiếu, gán số đăng ký và duyệt từng bản nháp.
          </DialogDescription>
        </DialogHeader>

        <div className={`${SCROLL_BODY} px-6 pb-4`}>
          {result ? (
            <LeafletImportResultView result={result} />
          ) : !limits ? (
            <LeafletUploadLimitsStatus
              failed={limitsQuery.isError}
              retrying={limitsQuery.isFetching}
              onRetry={() => void limitsQuery.refetch()}
            />
          ) : (
            <Tabs
              value={tab}
              onValueChange={(v) => setTab(v as ImportTab)}
            >
              <TabsList className='mb-3'>
                <TabsTrigger value='images' disabled={importDrafts.isPending}>Ảnh (ZIP)</TabsTrigger>
                <TabsTrigger value='documents' disabled={importDrafts.isPending}>PDF/DOCX</TabsTrigger>
              </TabsList>
              {(['images', 'documents'] as const).map((t) => (
                <TabsContent key={t} value={t}>
                  <LeafletImportTab
                    tab={t}
                    limits={limits}
                    files={filesByTab[t]}
                    onFiles={(next) => setFilesByTab((m) => ({ ...m, [t]: next }))}
                    plan={t === tab ? plan : null}
                    reading={t === tab && reading}
                    error={t === tab ? error : null}
                    disabled={importDrafts.isPending}
                  />
                </TabsContent>
              ))}
            </Tabs>
          )}
        </div>

        <DialogFooter className='px-6 pb-5'>
          {result ? (
            <>
              <Button variant='outline' onClick={reset}>Nhập tiếp</Button>
              <Button onClick={viewDrafts}>Xem bản nháp</Button>
            </>
          ) : (
            <>
              <Button variant='outline' disabled={importDrafts.isPending} onClick={() => handleClose(false)}>Huỷ</Button>
              <Button disabled={!canSubmit} onClick={submit}>
                {importDrafts.isPending ? <Loader2 className='size-4 animate-spin' /> : <Upload className='size-4' />}
                {importDrafts.isPending ? 'Đang tải lên...' : plan && plan.count > 0 ? `Tải lên ${plan.count} thuốc` : 'Tải lên'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
