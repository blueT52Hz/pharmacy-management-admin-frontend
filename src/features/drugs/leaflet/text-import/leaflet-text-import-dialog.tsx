import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { LeafletTextImportResult } from '@/api/contract'
import { useImportLeafletText } from '@/api/hooks/use-drug-leaflet-versions'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { leafletErrorMessage } from '../leaflet-error-message'
import { LeafletTextImportFormat } from './leaflet-text-import-format'
import { LeafletTextImportPicker } from './leaflet-text-import-picker'
import { LeafletTextImportResultView } from './leaflet-text-import-result'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Nhập danh sách HDSD từ CSV / TXT: chọn 1 file CSV hoặc ZIP `.txt`, "Kiểm tra trước" (chạy thử, không ghi) rồi "Nhập".
 * Mỗi dòng khớp đúng 1 thuốc theo số đăng ký thì thành 1 version đã gắn thuốc.
 */
export function LeafletTextImportDialog({ open, onOpenChange }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<LeafletTextImportResult | null>(null)
  const importText = useImportLeafletText()

  const reset = () => {
    setFile(null)
    setResult(null)
  }

  const handleClose = (next: boolean) => {
    // Đang gửi thì không cho đóng, tránh mất kết quả.
    if (!next && importText.isPending) return
    onOpenChange(next)
    if (!next) reset()
  }

  const changeFile = (f: File | null) => {
    setFile(f)
    // Đổi hoặc bỏ file thì kết quả kiểm tra cũ không còn đúng.
    setResult(null)
  }

  const run = (dryRun: boolean) => {
    if (!file) return
    importText.mutate({ file, dryRun }, {
      onSuccess: setResult,
      onError: (e) => toast.error(leafletErrorMessage(e)),
    })
  }

  const done = result !== null && !result.dryRun
  // Chỉ cho "Nhập" sau khi đã kiểm tra đúng file đang chọn.
  const checked = result !== null && result.dryRun
  const pending = importText.isPending
  // Nút nào đang chạy: theo lần gửi hiện tại, không theo kết quả cũ.
  const runningDryRun = pending && importText.variables?.dryRun === true
  const runningImport = pending && importText.variables?.dryRun === false
  // Gợi ý ở footer: chưa kiểm tra thì nhắc bấm "Kiểm tra trước"; đã kiểm tra mà không có dòng nào thì báo.
  const hint = !file
    ? null
    : !checked
      ? 'Bấm "Kiểm tra trước" để xem từng dòng sẽ khớp thuốc nào - chưa ghi gì.'
      : result.created === 0
        ? 'Không có dòng nào để nhập.'
        : null
  const importDisabled = !file || !checked || !result?.created || pending
  const importButton = (
    <Button disabled={importDisabled} onClick={() => run(false)}>
      {runningImport ? <Loader2 className='size-4 animate-spin' /> : null}
      {checked && result?.created ? `Nhập ${result.created} dòng` : 'Nhập'}
    </Button>
  )

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${SCROLL_DIALOG_CONTENT} h-[90svh] sm:max-w-6xl`}>
        <DialogHeader className='px-6 pt-5 pb-3 text-start'>
          <DialogTitle>Nhập danh sách HDSD từ CSV / TXT</DialogTitle>
          <DialogDescription>
            Mỗi dòng khớp đúng 1 thuốc theo số đăng ký thì tạo 1 phiên bản tờ HDSD đã gắn thuốc đó.
          </DialogDescription>
        </DialogHeader>

        <div className='relative flex min-h-0 flex-1 flex-col gap-3 px-6 pb-4'>
          {result ? (
            <>
              {!done && (
                <div className='flex shrink-0 flex-col'>
                  <LeafletTextImportPicker file={file} disabled={pending} onFile={changeFile} />
                </div>
              )}
              <LeafletTextImportResultView result={result} />
            </>
          ) : (
            <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto lg:grid lg:grid-cols-2 lg:grid-rows-1 lg:overflow-hidden'>
              <div className='min-w-0 lg:min-h-0 lg:overflow-y-auto lg:pe-1'>
                <LeafletTextImportFormat />
              </div>
              <div className='flex min-w-0 flex-col lg:min-h-0 lg:ps-1'>
                <LeafletTextImportPicker file={file} disabled={pending} onFile={changeFile} />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className='px-6 pb-5'>
          {done ? (
            <>
              <Button variant='outline' onClick={reset}>Nhập tiếp</Button>
              <Button onClick={() => handleClose(false)}>Đóng</Button>
            </>
          ) : (
            <>
              {hint && <p className='text-xs text-muted-foreground sm:me-auto sm:self-center'>{hint}</p>}
              <Button variant='outline' disabled={pending} onClick={() => handleClose(false)}>Huỷ</Button>
              <Button variant='secondary' disabled={!file || pending} onClick={() => run(true)}>
                {runningDryRun ? <Loader2 className='size-4 animate-spin' /> : null}
                Kiểm tra trước
              </Button>
              {file && !checked && !pending ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0}>{importButton}</span>
                  </TooltipTrigger>
                  <TooltipContent>Cần kiểm tra trước</TooltipContent>
                </Tooltip>
              ) : (
                importButton
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
