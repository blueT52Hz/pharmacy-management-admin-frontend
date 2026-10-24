import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { StockCountEditorPage } from '@/features/stock-counts/editor/stock-count-editor-page'

// Tạo phiếu cần quyền đếm; phiếu chỉ được tạo trên server khi bấm "Lưu tạm" lần đầu.
export const Route = createFileRoute('/_authenticated/stock-counts/new')({
  beforeLoad: requirePermission('stock-adjustment:create'),
  component: () => <StockCountEditorPage />,
})
