import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImportResultDialog, type ImportResult } from '@/components/stock-doc/doc-excel-import-ui'
import { downloadInternalUseTemplate, readInternalUseFile } from './internal-use-excel'
import type { InternalUseEditor } from './use-internal-use-editor'

export const downloadIuTemplate = () => void downloadInternalUseTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả sống ở cấp TRANG (`element`) — như Kiểm kho. */
export function useInternalUseExcelImport(editor: InternalUseEditor) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const { totals, errors, imported } = await readInternalUseFile(file, editor.stockRows)
      if (imported) editor.addDrugs(totals)
      setResult({ fileName: file.name, imported, errors })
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
      <ImportResultDialog result={result} onClose={() => setResult(null)} onTemplate={downloadIuTemplate} />
    </>
  )
  return { open: () => inputRef.current?.click(), busy, element }
}
