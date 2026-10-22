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
      // Gộp theo thuốc (cộng SL, giữ giá/giảm giá/số dòng của dòng đầu) rồi addDrug MỘT lần mỗi thuốc.
      const byDrug = new Map<string, { rowNo: number; code: string; qty: number; cost: number | null; discount: number; rows: number }>()
      for (const r of ok) {
        const d = editor.findDrugByCode(r.code)
        if (!d || d.status !== 'active') { more.push({ rowNo: r.rowNo, code: r.code, message: 'Mã hàng không có hoặc đã ngừng kinh doanh' }); continue }
        const g = byDrug.get(d.id)
        if (g) { g.qty += r.qty; g.rows++ } else byDrug.set(d.id, { ...r, rows: 1 })
      }
      let imported = 0
      // Chế độ BE: BE không có chiết khấu dòng → bỏ cột giảm giá của file, báo một lần.
      if (editor.beMode && [...byDrug.values()].some((g) => g.discount > 0)) {
        toast.warning('BE không hỗ trợ chiết khấu theo dòng — đã bỏ cột giảm giá trong file')
      }
      for (const [drugId, g] of byDrug) {
        const res = editor.addDrug(drugId, g.qty, { unitCost: g.cost ?? undefined, discount: g.discount })
        if (res === 'exists') more.push({ rowNo: g.rowNo, code: g.code, message: 'Hàng theo lô đã có trên phiếu — nhập thêm lô trên màn hình' })
        else imported += g.rows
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
