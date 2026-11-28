import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { StockCountEditorPage } from '@/features/stock-counts/editor/stock-count-editor-page'

function StockCountRoute() {
  const { id } = Route.useParams()
  // key: đổi phiếu → bản nháp cục bộ làm lại từ đầu.
  return <StockCountEditorPage key={id} id={id} />
}

// Phiếu tạm: sửa tiếp (nếu có quyền đếm). Đã cân bằng kho / đã huỷ: chỉ xem.
export const Route = createFileRoute('/_authenticated/stock-counts/$id')({
  beforeLoad: requirePermission('stock-adjustment:read'),
  component: StockCountRoute,
})
