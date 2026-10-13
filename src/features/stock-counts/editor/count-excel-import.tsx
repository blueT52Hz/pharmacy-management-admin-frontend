import { useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  ExcelButton,
  ExcelEmptyBlock,
  ImportResultDialog,
  type ImportResult,
} from '@/components/stock-doc/doc-excel-import-ui'
import { downloadCountTemplate, readCountFile, resolveCountRows } from './count-excel'
import type { StockCountEditor } from './use-stock-count-editor'

const downloadTemplate = () => void downloadCountTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/**
 * "Thêm sản phẩm từ file excel" như KiotViet. Ô chọn file + hộp kết quả sống ở cấp TRANG
 * (`element`) — khối trống của bảng biến mất ngay khi nhập xong, không được giữ hộp kết quả.
 */
export function useCountExcelImport(editor: StockCountEditor) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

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
      <ImportResultDialog result={result} onClose={() => setResult(null)} onTemplate={downloadTemplate} />
    </>
  )

  return { open: () => inputRef.current?.click(), busy, element }
}

type Trigger = { open: () => void; busy: boolean }

/** Khối giữa bảng khi phiếu chưa có hàng (KiotViet). */
export function CountExcelEmptyBlock({ open, busy }: Trigger) {
  return (
    <ExcelEmptyBlock
      open={open}
      busy={busy}
      onTemplate={downloadTemplate}
      hint='hoặc thêm hàng bằng ô tìm kiếm (F3) / nút Chọn nhóm hàng'
    />
  )
}

/** Nút nhỏ cạnh ô tìm khi phiếu đã có hàng — nhập thêm từ file. */
export function CountExcelButton({ open, busy }: Trigger) {
  return <ExcelButton open={open} busy={busy} />
}
