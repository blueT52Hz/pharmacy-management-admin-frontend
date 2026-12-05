import { FileSpreadsheet, FileUp, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Hướng dẫn trần dòng, hiện cuối khối Excel và hộp kết quả. */
export const LINE_LIMIT_HINT = 'Mỗi phiếu tối đa 200 dòng (mỗi lô là 1 dòng); file làm phiếu vượt 200 dòng sẽ bị chặn cả file.'

export type ImportRowError = { rowNo: number; code: string; message: string }
export type ImportResult = { fileName: string; imported: number; errors: ImportRowError[]; /** Ghi chú nhẹ (vd dòng khớp bằng barcode). */ notes?: string[] }
type Trigger = { open: () => void; busy: boolean }

export const PROCESSING_TEXT = 'Đang xử lý file…'

/** Khối giữa bảng khi phiếu chưa có hàng (KiotViet "Thêm sản phẩm từ file excel"). */
export function ExcelEmptyBlock({ open, busy, onTemplate, hint }: Trigger & { onTemplate: () => void; hint: string }) {
  return (
    <div className='flex flex-col items-center gap-3 py-16 text-center'>
      <FileSpreadsheet className='size-12 text-emerald-600/70' strokeWidth={1.25} />
      <p className='text-base font-semibold'>Thêm sản phẩm từ file excel</p>
      <p className='text-muted-foreground text-sm'>
        (Tải về file mẫu:{' '}
        <button type='button' className='text-sky-600 hover:underline dark:text-sky-400' onClick={onTemplate}>
          Excel file
        </button>
        )
      </p>
      <Button onClick={open} disabled={busy}>
        {busy ? <Loader2 className='size-4 animate-spin' /> : <FileUp className='size-4' />}
        {busy ? PROCESSING_TEXT : 'Chọn file dữ liệu'}
      </Button>
      <p className='text-muted-foreground text-xs'>{hint}</p>
      <p className='text-muted-foreground text-xs'>{LINE_LIMIT_HINT}</p>
    </div>
  )
}

/** Nút nhỏ cạnh ô tìm khi phiếu đã có hàng — nhập thêm từ file. Đang xử lý: nút khoá + vòng xoay + chữ. */
export function ExcelButton({ open, busy }: Trigger) {
  if (busy) {
    return (
      <Button variant='outline' size='sm' className='h-9' disabled aria-busy='true'>
        <Loader2 className='size-4 animate-spin' />
        <span role='status'>{PROCESSING_TEXT}</span>
      </Button>
    )
  }
  return (
    <Button variant='outline' size='icon' className='size-9' title='Thêm hàng từ file Excel' aria-label='Thêm hàng từ file Excel' onClick={open}>
      <FileUp className='size-4' />
    </Button>
  )
}

/** Hộp kết quả nhập file: số dòng đã nhập + danh sách dòng lỗi. */
export function ImportResultDialog({ result, onClose, onTemplate }: { result: ImportResult | null; onClose: () => void; onTemplate: () => void }) {
  return (
    <Dialog open={result !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>Kết quả nhập file</DialogTitle>
          <DialogDescription>
            {result?.fileName}: đã nhập <strong>{result?.imported ?? 0}</strong> dòng
            {result?.errors.length ? <>, bỏ qua <strong>{result.errors.length}</strong> dòng lỗi</> : ''}. Bấm
            &quot;Lưu tạm&quot; để lưu vào phiếu.
          </DialogDescription>
        </DialogHeader>
        {!!result?.notes?.length && (
          <ul className='text-muted-foreground max-h-24 space-y-0.5 overflow-y-auto text-xs'>
            {result.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}
        {!!result?.errors.length && (
          <ul className='max-h-64 space-y-1 overflow-y-auto rounded-md border p-2 text-sm'>
            {result.errors.map((e) => (
              <li key={e.rowNo} className='flex gap-2'>
                <span className='text-muted-foreground w-16 shrink-0'>Dòng {e.rowNo}</span>
                <span className='w-24 shrink-0 truncate font-medium'>{e.code || '-'}</span>
                <span className='text-destructive'>{e.message}</span>
              </li>
            ))}
          </ul>
        )}
        <p className='text-muted-foreground text-xs'>{LINE_LIMIT_HINT}</p>
        <DialogFooter>
          {!!result?.errors.length && <Button variant='outline' onClick={onTemplate}>Tải file mẫu</Button>}
          <Button onClick={onClose}>Đóng</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
