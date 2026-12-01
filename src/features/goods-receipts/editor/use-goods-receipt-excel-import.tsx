import { toast } from 'sonner'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { assertDocLineRoom, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport, useLatest } from '@/components/stock-doc/use-excel-file-import'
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
    return n + g.lots.filter((l) => !l.lotNumber.trim() || !have?.lots.some((e) => sameLot(e.lotNumber, l.lotNumber))).length
  }, 0)
}

/**
 * Ghi các hàng của file vào phiếu. Trả số dòng Excel đã nhập + lỗi dòng phát sinh ở bước ghi; `notes` được thêm ghi chú nhẹ.
 * Tách riêng (nhận `editor`) để test được mà không cần render hook.
 */
export function applyReceiptGroups(editor: GoodsReceiptEditor, groups: ReceiptGroup[], notes: string[]) {
  const more: ImportRowError[] = []
  const itemNotes: Record<string, string> = {}
  let imported = 0
  let noLotLines = 0
  for (const g of groups) {
    const notFound = { rowNo: g.rowNo, code: g.code, message: 'Không tìm thấy trong danh mục đã tải, tải lại trang' }
    if (!editor.drugOf(g.drugId)) { more.push(notFound); continue }
    // Hàng đã có trên phiếu với ĐVT khác: không đổi ĐVT dòng đang có (đổi sẽ lệch SL/giá của dòng cũ).
    // ĐVT trống trong file = đơn vị gốc, nên cũng phải so (vd phiếu đang để Hộp mà file ghi SL theo đơn vị gốc).
    const have = editor.items.find((i) => i.drugId === g.drugId)
    const fileUnitId = g.unitId ?? editor.drugOf(g.drugId)?.baseUnitId
    if (have && fileUnitId !== have.unitId) {
      for (const l of g.lots) for (const rowNo of l.rowNos) more.push({ rowNo, code: g.code, message: 'Hàng đã có trên phiếu với ĐVT khác (ĐVT trống trong file = đơn vị gốc), đổi ĐVT trên phiếu hoặc ghi đúng ĐVT trong file' })
      continue
    }
    // Hàng đã có trên phiếu: giá/giảm giá trong file không áp (chỉ dòng mới nhận giá) → báo nhẹ nếu khác.
    if (have && g.cost !== null && (g.cost !== have.unitCost || g.discount !== have.discount)) {
      notes.push(`Dòng ${g.rowNo}: hàng ${g.code} đã có trên phiếu, giữ đơn giá hiện tại (bỏ qua đơn giá/giảm giá trong file)`)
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
    const noLot = g.lots.filter((l) => !l.lotNumber.trim()).length
    if (noLot) noLotLines += noLot
    for (const lotNumber of res.conflicts) {
      const lot = g.lots.find((l) => sameLot(l.lotNumber, lotNumber))
      // Lô gộp từ nhiều dòng Excel: mọi dòng đó đều bị bỏ → báo và trừ từng dòng.
      for (const rowNo of lot?.rowNos ?? [g.rowNo]) {
        lost++
        more.push({ rowNo, code: g.code, message: `Số lô ${lotNumber} đã có trên phiếu với ngày sản xuất / hạn dùng khác` })
      }
    }
    imported += g.rows - lost
    if (g.note) itemNotes[g.drugId] = g.note
  }
  if (noLotLines) notes.push(`${noLotLines} dòng chưa có Số lô — hãy điền trên phiếu trước khi Lưu/Hoàn thành`)
  // Ghi chú trong file ghi đè ghi chú cũ của đúng hàng đó; gộp một lần để không đè lẫn nhau.
  if (Object.keys(itemNotes).length) editor.setHeader({ itemNotes: { ...editor.header.itemNotes, ...itemNotes } })
  return { imported, more }
}

/**
 * Ô chọn file + hộp kết quả ở cấp trang. Mỗi dòng Excel = một lô (NSX + HSD bắt buộc; Số lô trống thì điền trên phiếu) của một hàng;
 * cùng hàng nhiều lô → nhiều lô trên cùng dòng hàng. ĐVT và Ghi chú tuỳ chọn (xem `planReceiptImport`).
 */
export function useGoodsReceiptExcelImport(editorNow: GoodsReceiptEditor, branchId: string | null) {
  const latest = useLatest(editorNow)
  return useExcelFileImport(async (file) => {
    const { ok, errors: parseErrors } = await readReceiptFile(file)
    const map = await resolveFileCodes(ok.map((r) => r.code), { branchId, scope: 'chain' })
    const editor = latest.current // sau các await: lấy editor mới nhất
    const { groups, errors, notes: planNotes } = planReceiptImport(ok, map, editor.unitsOf, parseErrors)
    const notes = [...planNotes]
    assertDocLineRoom(receiptLineCount(editor.items), addedLines(editor, groups))
    const { imported, more } = applyReceiptGroups(editor, groups, notes)
    const all = [...errors, ...more].sort((a, b) => a.rowNo - b.rowNo)
    return { fileName: file.name, imported, errors: all, notes }
  }, downloadGrTemplate)
}
