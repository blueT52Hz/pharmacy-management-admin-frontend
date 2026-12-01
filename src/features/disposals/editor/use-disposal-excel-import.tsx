import { toast } from 'sonner'
import { assertDocLineRoom, newLotLines, planLotImport, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport, useLatest } from '@/components/stock-doc/use-excel-file-import'
import { downloadDisposalTemplate, readDisposalFile } from './disposal-excel'
import type { DisposalEditor } from './use-disposal-editor'

/** Chỉ hàng còn lô tồn > 0 ở chi nhánh của phiếu. */
const SCOPE = 'branch-in-stock' as const
/** Phiếu huỷ được chọn cả lô hết hạn (cùng luật với `use-disposal-editor`). */
const RULES = { allowExpired: true }

export const downloadDpTemplate = () => void downloadDisposalTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/**
 * Ô chọn file + hộp kết quả sống ở cấp TRANG (`element`). Mỗi dòng: Mã hàng + SL huỷ, Số lô (tuỳ chọn) và Ghi chú (tuỳ chọn).
 * Có Số lô → đúng lô đó; trống → rải theo HSD sớm nhất. Giới hạn 200 dòng đếm theo DÒNG LÔ.
 */
export function useDisposalExcelImport(editorNow: DisposalEditor, branchId: string | null) {
  const latest = useLatest(editorNow)
  return useExcelFileImport(async (file) => {
    const parsed = await readDisposalFile(file)
    const map = await resolveFileCodes(parsed.rows.map((r) => r.code), { branchId, scope: SCOPE })
    const editor = latest.current // sau các await: lấy editor mới nhất
    const current = Object.fromEntries(editor.groups.flatMap((g) => g.lots.map((l) => [l.lotId, l.qty])))
    const plan = planLotImport(parsed.rows, map, SCOPE, editor.stockRows, RULES, current, 'last-lot', parsed.errors)
    assertDocLineRoom(editor.lines.length, newLotLines(plan.add, current))
    if (plan.imported) editor.addLotQty(plan.add, plan.drugIds, plan.itemNotes)
    return { fileName: file.name, imported: plan.imported, errors: plan.errors, notes: plan.notes }
  }, downloadDpTemplate, !editorNow.stockLoading)
}
