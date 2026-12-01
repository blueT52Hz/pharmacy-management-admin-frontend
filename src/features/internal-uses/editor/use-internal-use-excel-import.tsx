import { toast } from 'sonner'
import { assertDocLineRoom, newLotLines, planLotImport, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport, useLatest } from '@/components/stock-doc/use-excel-file-import'
import { downloadInternalUseTemplate, readInternalUseFile } from './internal-use-excel'
import type { InternalUseEditor } from './use-internal-use-editor'

/** Chỉ hàng còn lô tồn > 0 ở chi nhánh của phiếu. */
const SCOPE = 'branch-in-stock' as const
/** Phiếu nội bộ KHÔNG được xuất lô hết hạn (cùng luật với `use-internal-use-editor`). */
const RULES = { allowExpired: false }

export const downloadIuTemplate = () => void downloadInternalUseTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/**
 * Ô chọn file + hộp kết quả sống ở cấp TRANG (`element`). Mỗi dòng: Mã hàng + SL xuất, Số lô tuỳ chọn
 * (có → đúng lô đó; trống → rải FEFO). Giới hạn 200 dòng đếm theo DÒNG LÔ.
 */
export function useInternalUseExcelImport(editorNow: InternalUseEditor, branchId: string | null) {
  const latest = useLatest(editorNow)
  return useExcelFileImport(async (file) => {
    const parsed = await readInternalUseFile(file)
    const map = await resolveFileCodes(parsed.rows.map((r) => r.code), { branchId, scope: SCOPE })
    const editor = latest.current // sau các await: lấy editor mới nhất
    const current = Object.fromEntries(editor.groups.flatMap((g) => g.lots.map((l) => [l.lotId, l.qty])))
    const plan = planLotImport(parsed.rows, map, SCOPE, editor.stockRows, RULES, current, 'last-lot', parsed.errors)
    assertDocLineRoom(editor.lines.length, newLotLines(plan.add, current))
    if (plan.imported) editor.addLotQty(plan.add, plan.drugIds)
    return { fileName: file.name, imported: plan.imported, errors: plan.errors, notes: plan.notes }
  }, downloadIuTemplate, !editorNow.stockLoading)
}
