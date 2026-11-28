import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { InternalUseEditorPage } from '@/features/internal-uses/editor/internal-use-editor-page'

function InternalUseRoute() {
  const { id } = Route.useParams()
  // key: đổi phiếu → bản nháp cục bộ làm lại từ đầu.
  return <InternalUseEditorPage key={id} id={id} />
}

// Phiếu tạm: sửa tiếp (nếu có quyền tạo). Hoàn thành / Đã huỷ: chỉ xem.
export const Route = createFileRoute('/_authenticated/internal-uses/$id')({
  beforeLoad: requirePermission('stock-adjustment:read'),
  component: InternalUseRoute,
})
