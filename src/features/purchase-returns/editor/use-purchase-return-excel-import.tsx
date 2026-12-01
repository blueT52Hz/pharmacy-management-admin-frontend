import { toast } from 'sonner'
import { assertDocLineRoom, newLotLines, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport, useLatest } from '@/components/stock-doc/use-excel-file-import'
import { downloadPurchaseReturnTemplate, planPurchaseReturnImport, readPurchaseReturnFile } from './purchase-return-excel'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'

export const downloadPrTemplate = () => void downloadPurchaseReturnTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả ở cấp TRANG. Chỉ dùng cho trả nhanh (không có phiếu nhập gốc). Dòng file: Số lô, Giá trả lại, Ghi chú đều tuỳ chọn. Giới hạn 200 dòng đếm theo dòng lô sau khi rải. */
export function usePurchaseReturnExcelImport(editorNow: PurchaseReturnEditor, branchId: string | null) {
  const latest = useLatest(editorNow)
  return useExcelFileImport(async (file) => {
    const parsed = await readPurchaseReturnFile(file)
    const codes = parsed.rows.map((r) => r.code)
    const map = await resolveFileCodes(codes, { branchId, scope: 'branch-in-stock' })
    const editor = latest.current // sau các await: lấy editor mới nhất
    const current = Object.fromEntries(editor.groups.flatMap((g) => g.lots.map((l) => [l.lotId, l.qty])))
    const plan = planPurchaseReturnImport(parsed.rows, map, editor.stockRows, current, parsed.errors)
    // Lô nhận SL mới mà trên phiếu chưa có SL = dòng mới.
    assertDocLineRoom(editor.lines.length, newLotLines(plan.add, current))
    if (plan.imported) editor.addLotQty(plan.add, plan.drugIds, { prices: plan.prices, notes: plan.itemNotes })
    return { fileName: file.name, imported: plan.imported, errors: plan.errors, notes: plan.notes }
  }, downloadPrTemplate, !editorNow.stockLoading)
}
