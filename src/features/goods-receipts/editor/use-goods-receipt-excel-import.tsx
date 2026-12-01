import { toast } from 'sonner'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { assertDocLineRoom, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport } from '@/components/stock-doc/use-excel-file-import'
import { receiptLineCount } from './goods-receipt-draft'
import { downloadReceiptTemplate, planReceiptImport, readReceiptFile, type ReceiptGroup } from './goods-receipt-excel'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

export const downloadGrTemplate = () => void downloadReceiptTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

const sameLot = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Số dòng LÔ file thêm vào phiếu (lô đã có trên phiếu chỉ cộng SL nên không tính; hàng không theo lô = 1 dòng). */
function addedLines(editor: GoodsReceiptEditor, groups: ReceiptGroup[]) {
  return groups.reduce((n, g) => {
    const have = editor.items.find((i) => i.drugId === g.drugId)
    if (!editor.tracksLots(g.drugId)) return n + (have ? 0 : 1)
    return n + g.lots.filter((l) => !have?.lots.some((e) => sameLot(e.lotNumber, l.lotNumber))).length
  }, 0)
}

/**
 * Ô chọn file + hộp kết quả ở cấp trang. Mỗi dòng Excel = một lô (Số lô + NSX + HSD bắt buộc) của một hàng;
 * cùng hàng nhiều lô → nhiều lô trên cùng dòng hàng. ĐVT và Ghi chú tuỳ chọn (xem `planReceiptImport`).
 */
export function useGoodsReceiptExcelImport(editor: GoodsReceiptEditor, branchId: string | null) {
  return useExcelFileImport(async (file) => {
    const { ok, errors: parseErrors } = await readReceiptFile(file)
    const map = await resolveFileCodes(ok.map((r) => r.code), { branchId, scope: 'chain' })
    const { groups, errors, notes } = planReceiptImport(ok, map, editor.unitsOf, parseErrors)
    assertDocLineRoom(receiptLineCount(editor.items), addedLines(editor, groups))
    const more: ImportRowError[] = []
    const itemNotes: Record<string, string> = {}
    let imported = 0
    for (const g of groups) {
      const notFound = { rowNo: g.rowNo, code: g.code, message: 'Không tìm thấy trong danh mục đã tải, tải lại trang' }
      if (!editor.drugOf(g.drugId)) { more.push(notFound); continue }
      // Hàng đã có trên phiếu với ĐVT khác: không đổi ĐVT dòng đang có (đổi sẽ lệch SL/giá của dòng cũ).
      const have = editor.items.find((i) => i.drugId === g.drugId)
      if (g.unitId && have && have.unitId !== g.unitId) {
        for (const l of g.lots) more.push({ rowNo: l.rowNo, code: g.code, message: 'Hàng đã có trên phiếu với ĐVT khác, đổi ĐVT trên phiếu hoặc bỏ cột ĐVT' })
        continue
      }
      const opts = { unitCost: g.cost ?? undefined, discount: g.discount, unitId: g.unitId }
      if (!editor.tracksLots(g.drugId)) {
        // Hàng không theo lô: không có lô trên phiếu, chỉ cộng SL.
        const res = editor.addDrug(g.drugId, g.lots.reduce((s, l) => s + l.qty, 0), opts)
        if (res === 'missing') { more.push(notFound); continue }
        imported += g.rows
        if (g.note) itemNotes[g.drugId] = g.note
        continue
      }
      const res = editor.addLots(g.drugId, g.lots, opts)
      if (res.status === 'missing') { more.push(notFound); continue }
      let lost = 0
      for (const lotNumber of res.conflicts) {
        const lot = g.lots.find((l) => sameLot(l.lotNumber, lotNumber))
        lost++
        more.push({ rowNo: lot?.rowNo ?? g.rowNo, code: g.code, message: `Số lô ${lotNumber} đã có trên phiếu với ngày sản xuất / hạn dùng khác` })
      }
      imported += g.rows - lost
      if (g.note) itemNotes[g.drugId] = g.note
    }
    // Ghi chú trong file ghi đè ghi chú cũ của đúng hàng đó; gộp một lần để không đè lẫn nhau.
    if (Object.keys(itemNotes).length) editor.setHeader({ itemNotes: { ...editor.header.itemNotes, ...itemNotes } })
    const all = [...errors, ...more].sort((a, b) => a.rowNo - b.rowNo)
    return { fileName: file.name, imported, errors: all, notes }
  }, downloadGrTemplate)
}
