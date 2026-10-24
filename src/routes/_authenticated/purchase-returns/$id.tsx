import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { PurchaseReturnEditorPage } from '@/features/purchase-returns/editor/purchase-return-editor-page'

function PurchaseReturnRoute() {
  const { id } = Route.useParams()
  // key: đổi phiếu → bản nháp cục bộ làm lại từ đầu.
  return <PurchaseReturnEditorPage key={id} id={id} />
}

// Phiếu tạm: sửa tiếp (nếu có quyền ghi). Đã trả / Đã hủy: chuyển về danh sách mở sẵn dòng.
export const Route = createFileRoute('/_authenticated/purchase-returns/$id')({
  beforeLoad: requirePermission('stock-adjustment:read'),
  component: PurchaseReturnRoute,
})
