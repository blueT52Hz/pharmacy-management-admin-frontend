import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImportResultDialog, type ImportResult } from './doc-excel-import-ui'

const GENERIC_ERROR = 'Không đọc được file. Hãy dùng file Excel theo mẫu.'

/**
 * Khung chung nhập Excel của 5 màn: ô chọn file ẩn + hộp kết quả + trạng thái `busy` (đọc file + gọi API tra mã).
 * `busy` bật NGAY khi chọn file (đồng bộ, trước mọi await) và tắt khi xong/lỗi; đang bận thì chọn file lần 2 bị chặn.
 * `run` trả kết quả để hiện hộp kết quả; ném lỗi → toast (message của lỗi, hoặc câu chung); trả `undefined` = đã tự báo (toast).
 */
export function useExcelFileImport(run: (file: File) => Promise<ImportResult | undefined>, onTemplate: () => void) {
  const inputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      const r = await run(file)
      if (r) setResult(r)
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : GENERIC_ERROR)
    } finally {
      busyRef.current = false
      setBusy(false)
      // Cho phép chọn lại đúng file vừa chọn.
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const element = (
    <>
      <input ref={inputRef} type='file' accept='.xlsx,.xls,.csv' className='hidden' disabled={busy} onChange={(e) => void onFile(e.target.files?.[0])} />
      <ImportResultDialog result={result} onClose={() => setResult(null)} onTemplate={onTemplate} />
    </>
  )
  return { open: () => { if (!busyRef.current) inputRef.current?.click() }, busy, element }
}
