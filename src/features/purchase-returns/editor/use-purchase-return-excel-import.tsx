import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImportResultDialog, type ImportResult } from '@/components/stock-doc/doc-excel-import-ui'
import { assertMaxDocLines, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { downloadPurchaseReturnTemplate, planPurchaseReturnImport, readPurchaseReturnFile } from './purchase-return-excel'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'

export const downloadPrTemplate = () => void downloadPurchaseReturnTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả ở cấp TRANG (như Xuất huỷ). Chỉ dùng cho trả nhanh (không có phiếu nhập gốc). */
export function usePurchaseReturnExcelImport(editor: PurchaseReturnEditor, branchId: string | null) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const parsed = await readPurchaseReturnFile(file)
      const codes = parsed.rows.map((r) => r.code)
      const map = await resolveFileCodes(codes, { branchId, scope: 'branch-in-stock' })
      assertMaxDocLines(map, codes)
      const current = Object.fromEntries(editor.groups.flatMap((g) => g.lots.map((l) => [l.lotId, l.qty])))
      const plan = planPurchaseReturnImport(parsed.rows, map, editor.stockRows, current, parsed.errors)
      if (plan.imported) editor.addLotQty(plan.add, plan.drugIds)
      setResult({ fileName: file.name, imported: plan.imported, errors: plan.errors, notes: plan.notes })
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : 'Không đọc được file. Hãy dùng file Excel theo mẫu.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const element = (
    <>
      <input ref={inputRef} type='file' accept='.xlsx,.xls,.csv' className='hidden' onChange={(e) => void onFile(e.target.files?.[0])} />
      <ImportResultDialog result={result} onClose={() => setResult(null)} onTemplate={downloadPrTemplate} />
    </>
  )
  return { open: () => inputRef.current?.click(), busy, element }
}
