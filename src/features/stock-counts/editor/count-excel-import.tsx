import { toast } from 'sonner'
import { assertDocLineRoom, resolveFileCodes } from '@/components/stock-doc/doc-excel-resolve'
import { useExcelFileImport } from '@/components/stock-doc/use-excel-file-import'
import { downloadCountTemplate, readCountFile, resolveCountRows } from './count-excel'
import type { StockCountEditor } from './use-stock-count-editor'

export const downloadCountExcelTemplate = () => void downloadCountTemplate().catch(() => toast.error('Tải file mẫu thất bại'))

/**
 * "Thêm sản phẩm từ file excel" như KiotViet. Ô chọn file + hộp kết quả sống ở cấp TRANG
 * (`element`) — khối trống của bảng biến mất ngay khi nhập xong, không được giữ hộp kết quả.
 * Giới hạn 200 dòng: thêm một hàng vào phiếu kiểm = thêm MỌI lô của hàng đó ở chi nhánh.
 */
export function useCountExcelImport(editor: StockCountEditor, branchId: string | null) {
  return useExcelFileImport(async (file) => {
    const rows = await readCountFile(file)
    if (rows.length === 0) {
      toast.error('File không có dòng dữ liệu nào')
      return undefined
    }
    const codes = rows.map((r) => r.code).filter(Boolean)
    const map = await resolveFileCodes(codes, { branchId, scope: 'branch-known' })
    const { entries, errors, notes } = resolveCountRows(rows, editor.lines, editor.stockRows, map)
    const newDrugs = new Set(entries.map((e) => e.drugId).filter((id) => !editor.hasDrug(id)))
    assertDocLineRoom(editor.lines.length, [...newDrugs].reduce((n, id) => n + editor.stockRows.filter((r) => r.drugId === id).length, 0))
    if (entries.length) editor.applyImport(entries)
    return { fileName: file.name, imported: entries.length, errors, notes }
  }, downloadCountExcelTemplate)
}
