import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImportResultDialog, type ImportResult, type ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { assertMaxDocLines, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { downloadReceiptTemplate, planReceiptImport, readReceiptFile } from './goods-receipt-excel'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

export const downloadGrTemplate = () => void downloadReceiptTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả ở cấp trang (như Xuất huỷ). Dòng trùng mã CỘNG SL vào dòng hàng không lô. */
export function useGoodsReceiptExcelImport(editor: GoodsReceiptEditor, branchId: string | null) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const { ok, errors: parseErrors } = await readReceiptFile(file)
      const codes = ok.map((r) => r.code)
      const map = await resolveFileCodes(codes, { branchId, scope: 'chain' })
      assertMaxDocLines(map, codes)
      const { groups, errors, notes } = planReceiptImport(ok, map, parseErrors)
      const more: ImportRowError[] = []
      // addDrug MỘT lần mỗi hàng. Hàng chưa có lô ở chi nhánh vẫn thêm được (phiếu nhập là loại đặc biệt).
      let imported = 0
      for (const g of groups) {
        if (!editor.drugOf(g.drugId)) {
          more.push({ rowNo: g.rowNo, code: g.code, message: 'Không tìm thấy trong danh mục đã tải, tải lại trang' })
          continue
        }
        const res = editor.addDrug(g.drugId, g.qty, { unitCost: g.cost ?? undefined, discount: g.discount })
        if (res === 'exists') more.push({ rowNo: g.rowNo, code: g.code, message: 'Hàng theo lô đã có trên phiếu — nhập thêm lô trên màn hình' })
        else if (res === 'missing') more.push({ rowNo: g.rowNo, code: g.code, message: 'Không tìm thấy trong danh mục đã tải, tải lại trang' })
        else imported += g.rows
      }
      const all = [...errors, ...more].sort((a, b) => a.rowNo - b.rowNo)
      setResult({ fileName: file.name, imported, errors: all, notes })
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
      <ImportResultDialog result={result} onClose={() => setResult(null)} onTemplate={downloadGrTemplate} />
    </>
  )
  return { open: () => inputRef.current?.click(), busy, element }
}
