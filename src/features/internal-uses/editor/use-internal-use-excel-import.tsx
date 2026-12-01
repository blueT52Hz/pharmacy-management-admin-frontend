import { toast } from 'sonner'
import { assertDocLineRoom, planQtyImport, rejectedToErrors, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport } from '@/components/stock-doc/use-excel-file-import'
import { downloadInternalUseTemplate, readInternalUseFile } from './internal-use-excel'
import type { InternalUseEditor } from './use-internal-use-editor'

/** Chỉ hàng còn lô tồn > 0 ở chi nhánh của phiếu. */
const SCOPE = 'branch-in-stock' as const

export const downloadIuTemplate = () => void downloadInternalUseTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/** Ô chọn file + hộp kết quả sống ở cấp TRANG (`element`). Giới hạn 200 dòng đếm theo DÒNG LÔ sau khi rải lô. */
export function useInternalUseExcelImport(editor: InternalUseEditor, branchId: string | null) {
  return useExcelFileImport(async (file) => {
    const parsed = await readInternalUseFile(file)
    const codes = parsed.rows.map((r) => r.code)
    const map = await resolveFileCodes(codes, { branchId, scope: SCOPE })
    const plan = planQtyImport(parsed.rows, map, SCOPE, parsed.errors)
    assertDocLineRoom(editor.lines.length, editor.projectedAddLines(plan.totals))
    const errors = plan.errors
    const rejected = Object.keys(plan.totals).length ? editor.addDrugs(plan.totals).noStock : []
    const imported = rejectedToErrors(plan.ok, rejected, 'Không còn lô tồn khả dụng (còn hạn) ở chi nhánh', errors)
    errors.sort((a, b) => a.rowNo - b.rowNo)
    return { fileName: file.name, imported, errors, notes: plan.notes }
  }, downloadIuTemplate)
}
