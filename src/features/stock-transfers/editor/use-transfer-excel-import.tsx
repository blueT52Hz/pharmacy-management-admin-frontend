import { toast } from 'sonner'
import { assertDocLineRoom, planLotImport, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport, useLatest } from '@/components/stock-doc/use-excel-file-import'
import { downloadTransferTemplate, readTransferFile } from './transfer-excel'
import type { TransferEditor } from './use-transfer-editor'

/** Chỉ hàng còn lô tồn > 0 ở chi nhánh gửi. */
const SCOPE = 'branch-in-stock' as const
/** Không chuyển lô hết hạn (cùng luật với `use-transfer-editor`). */
const RULES = { allowExpired: false }

export const downloadTfTemplate = () => void downloadTransferTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/**
 * Mỗi dòng: Mã hàng + Số lượng, Số lô (tuỳ chọn). Có Số lô → đúng lô đó (không có / không đủ tồn → lỗi dòng);
 * trống → rải theo HSD sớm nhất, tách nhiều lô. Vượt TỔNG tồn → lỗi dòng (điều chuyển không cho vượt tồn).
 */
export function useTransferExcelImport(editorNow: TransferEditor, branchId: string | null) {
  const latest = useLatest(editorNow)
  return useExcelFileImport(async (file) => {
    const parsed = await readTransferFile(file)
    const map = await resolveFileCodes(parsed.rows.map((r) => r.code), { branchId, scope: SCOPE })
    const editor = latest.current // sau các await: lấy editor mới nhất
    const current: Record<string, number> = {}
    for (const l of editor.lines) current[l.lotId] = (current[l.lotId] ?? 0) + l.qty
    const plan = planLotImport(parsed.rows, map, SCOPE, editor.stockRows, RULES, current, 'error', parsed.errors)
    // Lô đã có dòng trên phiếu (kể cả SL 0) không thêm dòng mới.
    const have = new Set(editor.lines.map((l) => l.lotId))
    const newLines = Object.entries(plan.add).filter(([lotId, n]) => n > 0 && !have.has(lotId)).length
    assertDocLineRoom(editor.lines.length, newLines)
    if (plan.imported) editor.addLotQty(plan.add)
    return { fileName: file.name, imported: plan.imported, errors: plan.errors, notes: plan.notes }
  }, downloadTfTemplate, !editorNow.stockLoading)
}
