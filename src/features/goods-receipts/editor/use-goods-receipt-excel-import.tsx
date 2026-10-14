import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImportResultDialog, type ImportResult, type ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { downloadReceiptTemplate, readReceiptFile } from './goods-receipt-excel'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

export const downloadGrTemplate = () => void downloadReceiptTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả ở cấp trang (như Xuất hủy). Dòng trùng mã CỘNG SL vào dòng hàng không lô. */
export function useGoodsReceiptExcelImport(editor: GoodsReceiptEditor) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const { ok, errors } = await readReceiptFile(file)
      const more: ImportRowError[] = []
      let imported = 0
      for (const r of ok) {
        const d = editor.findDrugByCode(r.code)
        if (!d || d.status !== 'active') { more.push({ rowNo: r.rowNo, code: r.code, message: 'Mã hàng không có hoặc đã ngừng kinh doanh' }); continue }
        editor.addDrug(d.id, r.qty, { unitCost: r.cost ?? undefined, discount: r.discount })
        imported++
      }
      setResult({ fileName: file.name, imported, errors: [...errors, ...more] })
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
