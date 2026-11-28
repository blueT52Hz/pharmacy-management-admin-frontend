import { ChevronDown, Download, FileSpreadsheet, FileUp, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

export type ImportRowError = { rowNo: number; code: string; message: string }
export type ImportResult = { fileName: string; imported: number; errors: ImportRowError[] }
type Trigger = { open: () => void; busy: boolean }

/**
 * Nút phụ "Nhập từ Excel" trên thanh công cụ phiếu (thay khối Excel lớn giữa bảng): menu chọn file / tải file mẫu.
 * Logic nhập giữ nguyên ở hook từng màn (`open` mở ô chọn file).
 */
export function DocExcelMenu({ open, busy, onTemplate }: Trigger & { onTemplate: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='outline' disabled={busy}>
          {busy ? <Loader2 className='size-4 animate-spin' /> : <FileSpreadsheet className='size-4' />}
          Nhập từ Excel
          <ChevronDown className='size-4 opacity-60' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem onSelect={open}>
          <FileUp className='size-4' />
          Chọn file dữ liệu
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onTemplate}>
          <Download className='size-4' />
          Tải file mẫu
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
          {!!result?.errors.length && <Button variant='outline' onClick={onTemplate}>Tải file mẫu</Button>}
          <Button onClick={onClose}>Đóng</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
