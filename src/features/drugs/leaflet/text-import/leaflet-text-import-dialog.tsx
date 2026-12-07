import { useRef, useState } from 'react'
import { FileSpreadsheet, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { LeafletTextImportResult } from '@/api/contract'
import { useImportLeafletText } from '@/api/hooks/use-drug-leaflet-versions'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'
import { leafletErrorMessage } from '../leaflet-error-message'
import { downloadBlob, SAMPLE_TEXT_IMPORT_CSV } from './leaflet-text-import-csv-files'
import { LeafletTextImportResultView } from './leaflet-text-import-result'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Nhập danh sách HDSD từ CSV / TXT: chọn 1 file CSV hoặc ZIP `.txt`, "Kiểm tra trước" (chạy thử, không ghi) rồi "Nhập".
 * Mỗi dòng khớp đúng 1 thuốc theo số đăng ký thì thành 1 version đã gắn thuốc.
 */
export function LeafletTextImportDialog({ open, onOpenChange }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<LeafletTextImportResult | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const importText = useImportLeafletText()

  const reset = () => {
    setFile(null)
    setResult(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleClose = (next: boolean) => {
    // Đang gửi thì không cho đóng, tránh mất kết quả.
    if (!next && importText.isPending) return
    onOpenChange(next)
    if (!next) reset()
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

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${SCROLL_DIALOG_CONTENT} sm:max-w-3xl`}>
        <DialogHeader className='px-6 pt-5 pb-3 text-start'>
          <DialogTitle>Nhập danh sách HDSD từ CSV / TXT</DialogTitle>
          <DialogDescription>
            Mỗi dòng khớp đúng 1 thuốc theo số đăng ký thì tạo 1 phiên bản tờ HDSD đã gắn thuốc đó, không qua OCR hay duyệt.
          </DialogDescription>
        </DialogHeader>

        <div className={`${SCROLL_BODY} space-y-3 px-6 pb-4`}>
          {!done && (
            <>
              <ul className='text-muted-foreground list-disc space-y-1 ps-5 text-xs'>
                <li>CSV mã hóa UTF-8, dòng đầu là tiêu đề. Cột bắt buộc: <b>Số đăng ký</b>, <b>rawText</b>. Tùy chọn: machineText, Tên thuốc.</li>
                <li>ZIP: mỗi file .txt là 1 thuốc, tên file là số đăng ký (ví dụ 300100126124.txt). Số đăng ký có ký tự / hoặc : thì dùng CSV.</li>
                <li>Tối đa 1000 dòng, 50 MiB. Không khớp hoặc khớp nhiều thuốc thì bỏ qua và báo cáo. Nội dung không đổi thì không tạo phiên bản mới.</li>
              </ul>
              <div className='flex flex-wrap items-center gap-2'>
                <input
                  ref={inputRef}
                  type='file'
                  accept='.csv,.zip,text/csv,application/zip'
                  disabled={pending}
                  aria-label='Chọn file CSV hoặc ZIP'
                  className='text-sm file:me-3 file:rounded-md file:border file:px-3 file:py-1.5 file:text-sm'
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null)
                    // Đổi file thì kết quả kiểm tra cũ không còn đúng.
                    setResult(null)
                  }}
                />
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  onClick={() => downloadBlob(new Blob([SAMPLE_TEXT_IMPORT_CSV], { type: 'text/csv;charset=utf-8' }), 'hdsd-mau.csv')}
                >
                  <FileSpreadsheet className='size-4' /> Tải file CSV mẫu
                </Button>
              </div>
            </>
          )}
          {result && <LeafletTextImportResultView result={result} />}
        </div>

        <DialogFooter className='px-6 pb-5'>
          {done ? (
            <>
              <Button variant='outline' onClick={reset}>Nhập tiếp</Button>
              <Button onClick={() => handleClose(false)}>Đóng</Button>
            </>
          ) : (
            <>
              <Button variant='outline' disabled={pending} onClick={() => handleClose(false)}>Huỷ</Button>
              <Button variant='secondary' disabled={!file || pending} onClick={() => run(true)}>
                {runningDryRun ? <Loader2 className='size-4 animate-spin' /> : null}
                Kiểm tra trước
              </Button>
              <Button disabled={!file || !checked || !result?.created || pending} onClick={() => run(false)}>
                {runningImport ? <Loader2 className='size-4 animate-spin' /> : null}
                {checked && result?.created ? `Nhập ${result.created} dòng` : 'Nhập'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
