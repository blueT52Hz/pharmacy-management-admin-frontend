import { toast } from 'sonner'
import { assertDocLineRoom, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport } from '@/components/stock-doc/use-excel-file-import'
import { downloadPurchaseReturnTemplate, planPurchaseReturnImport, readPurchaseReturnFile } from './purchase-return-excel'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'

export const downloadPrTemplate = () => void downloadPurchaseReturnTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả ở cấp TRANG. Chỉ dùng cho trả nhanh (không có phiếu nhập gốc). Giới hạn 200 dòng đếm theo dòng lô sau khi rải. */
export function usePurchaseReturnExcelImport(editor: PurchaseReturnEditor, branchId: string | null) {
  return useExcelFileImport(async (file) => {
    const parsed = await readPurchaseReturnFile(file)
    const codes = parsed.rows.map((r) => r.code)
    const map = await resolveFileCodes(codes, { branchId, scope: 'branch-in-stock' })
    const current = Object.fromEntries(editor.groups.flatMap((g) => g.lots.map((l) => [l.lotId, l.qty])))
    const plan = planPurchaseReturnImport(parsed.rows, map, editor.stockRows, current, parsed.errors)
    // Lô nhận SL mới mà trên phiếu chưa có SL = dòng mới.
    const newLines = Object.entries(plan.add).filter(([lotId, n]) => n > 0 && !(current[lotId] > 0)).length
    assertDocLineRoom(editor.lines.length, newLines)
    if (plan.imported) editor.addLotQty(plan.add, plan.drugIds)
    return { fileName: file.name, imported: plan.imported, errors: plan.errors, notes: plan.notes }
  }, downloadPrTemplate)
}
