import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImportResultDialog, type ImportResult } from '@/components/stock-doc/doc-excel-import-ui'
import { assertMaxDocLines, planQtyImport, rejectedToErrors, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { downloadInternalUseTemplate, readInternalUseFile } from './internal-use-excel'
import type { InternalUseEditor } from './use-internal-use-editor'

/** Chỉ hàng còn lô tồn > 0 ở chi nhánh của phiếu. */
const SCOPE = 'branch-in-stock' as const

export const downloadIuTemplate = () => void downloadInternalUseTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả sống ở cấp TRANG (`element`) — như Kiểm kho. */
export function useInternalUseExcelImport(editor: InternalUseEditor, branchId: string | null) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const parsed = await readInternalUseFile(file)
      const codes = parsed.rows.map((r) => r.code)
      const map = await resolveFileCodes(codes, { branchId, scope: SCOPE })
      assertMaxDocLines(map, codes)
      const plan = planQtyImport(parsed.rows, map, SCOPE, parsed.errors)
      const errors = plan.errors
      const rejected = Object.keys(plan.totals).length ? editor.addDrugs(plan.totals).noStock : []
      const imported = rejectedToErrors(plan.ok, rejected, 'Hết tồn còn hạn ở chi nhánh', errors)
      errors.sort((a, b) => a.rowNo - b.rowNo)
      setResult({ fileName: file.name, imported, errors, notes: plan.notes })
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
