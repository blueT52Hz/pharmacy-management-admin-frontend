import { useRef, useState } from 'react'
import { FileSpreadsheet, FileUp, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { downloadCountTemplate, readCountFile, resolveCountRows, type ImportError } from './count-excel'
import type { StockCountEditor } from './use-stock-count-editor'

type Result = { fileName: string; imported: number; errors: ImportError[] }

const downloadTemplate = () => void downloadCountTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/**
 * "Thêm sản phẩm từ file excel" như KiotViet. Ô chọn file + hộp kết quả sống ở cấp TRANG
 * (`element`) — khối trống của bảng biến mất ngay khi nhập xong, không được giữ hộp kết quả.
 */
export function useCountExcelImport(editor: StockCountEditor) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const rows = await readCountFile(file)
      if (rows.length === 0) {
        toast.error('File không có dòng dữ liệu nào')
        return
      }
      const { entries, errors } = resolveCountRows(rows, editor.lines, editor.stockRows)
      if (entries.length) editor.applyImport(entries)
      setResult({ fileName: file.name, imported: entries.length, errors })
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : 'Không đọc được file. Hãy dùng file Excel theo mẫu.')
    } finally {
      setBusy(false)
      // Cho phép chọn lại đúng file vừa chọn.
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const element = (
    <>
      <input
        ref={inputRef}
        type='file'
        accept='.xlsx,.xls,.csv'
        className='hidden'
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <Dialog open={result !== null} onOpenChange={(o) => !o && setResult(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader className='text-start'>
            <DialogTitle>Kết quả nhập file</DialogTitle>
            <DialogDescription>
              {result?.fileName}: đã nhập <strong>{result?.imported ?? 0}</strong> dòng
              {result?.errors.length ? <>, bỏ qua <strong>{result.errors.length}</strong> dòng lỗi</> : ''}. Bấm
              &quot;Lưu tạm&quot; để lưu vào phiếu.
            </DialogDescription>
          </DialogHeader>
          {!!result?.errors.length && (
            <ul className='max-h-64 space-y-1 overflow-y-auto rounded-md border p-2 text-sm'>
              {result.errors.map((e) => (
                <li key={e.rowNo} className='flex gap-2'>
                  <span className='text-muted-foreground w-16 shrink-0'>Dòng {e.rowNo}</span>
                  <span className='w-24 shrink-0 truncate font-medium'>{e.code || '—'}</span>
                  <span className='text-destructive'>{e.message}</span>
                </li>
              ))}
            </ul>
          )}
          <DialogFooter>
            {!!result?.errors.length && <Button variant='outline' onClick={downloadTemplate}>Tải file mẫu</Button>}
            <Button onClick={() => setResult(null)}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )

  return { open: () => inputRef.current?.click(), busy, element }
}

type Trigger = { open: () => void; busy: boolean }

/** Khối giữa bảng khi phiếu chưa có hàng (KiotViet). */
export function CountExcelEmptyBlock({ open, busy }: Trigger) {
  return (
    <div className='flex flex-col items-center gap-3 py-16 text-center'>
      <FileSpreadsheet className='size-12 text-emerald-600/70' strokeWidth={1.25} />
      <p className='text-base font-semibold'>Thêm sản phẩm từ file excel</p>
      <p className='text-muted-foreground text-sm'>
        (Tải về file mẫu:{' '}
        <button type='button' className='text-sky-600 hover:underline dark:text-sky-400' onClick={downloadTemplate}>
          Excel file
        </button>
        )
      </p>
      <Button onClick={open} disabled={busy}>
        {busy ? <Loader2 className='size-4 animate-spin' /> : <FileUp className='size-4' />}
        Chọn file dữ liệu
      </Button>
      <p className='text-muted-foreground text-xs'>hoặc thêm hàng bằng ô tìm kiếm (F3) / nút Chọn nhóm hàng</p>
    </div>
  )
}

/** Nút nhỏ cạnh ô tìm khi phiếu đã có hàng — nhập thêm từ file. */
export function CountExcelButton({ open, busy }: Trigger) {
  return (
    <Button
      variant='outline'
      size='icon'
      className='size-9'
      title='Thêm hàng từ file Excel'
      aria-label='Thêm hàng từ file Excel'
      disabled={busy}
      onClick={open}
    >
      {busy ? <Loader2 className='size-4 animate-spin' /> : <FileUp className='size-4' />}
    </Button>
  )
}
