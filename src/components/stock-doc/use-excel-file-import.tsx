import { useLayoutEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImportResultDialog, type ImportResult } from './doc-excel-import-ui'

/**
 * Giá trị MỚI NHẤT của editor. `run` chạy bất đồng bộ (đọc file + gọi API) nên editor chụp lúc chọn file có thể đã cũ
 * (người dùng thêm hàng bằng F3 trong lúc chờ): đọc `latest.current` SAU các await để đếm trần 200 dòng đúng.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value)
  useLayoutEffect(() => { ref.current = value })
  return ref
}

export const NOT_READY = 'Đang tải tồn kho, thử lại sau giây lát'
const GENERIC_ERROR = 'Không đọc được file. Hãy dùng file Excel theo mẫu.'

/**
 * Khung chung nhập Excel của 5 màn: ô chọn file ẩn + hộp kết quả + trạng thái `busy` (đọc file + gọi API tra mã).
 * `busy` bật NGAY khi chọn file (đồng bộ, trước mọi await) và tắt khi xong/lỗi; đang bận thì chọn file lần 2 bị chặn.
 * `ready` = false (màn theo lô khi tồn kho chưa tải xong): chặn mở/đọc file và báo toast, vì đối chiếu lô cần tồn kho đầy đủ.
 * `run` trả kết quả để hiện hộp kết quả; ném lỗi → toast (message của lỗi, hoặc câu chung); trả `undefined` = đã tự báo (toast).
 */
export function useExcelFileImport(run: (file: File) => Promise<ImportResult | undefined>, onTemplate: () => void, ready = true) {
  const inputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file || busyRef.current) return
    if (!ready) {
      toast.error(NOT_READY)
      if (inputRef.current) inputRef.current.value = ''
      return
    }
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
  return { open: () => {
      if (busyRef.current) return
      if (!ready) { toast.error(NOT_READY); return }
      inputRef.current?.click()
    }, busy, element }
}
