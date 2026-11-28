import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DisposalEditorPage } from '@/features/disposals/editor/disposal-editor-page'

function DisposalRoute() {
  const { id } = Route.useParams()
  // key: đổi phiếu → bản nháp cục bộ làm lại từ đầu.
  return <DisposalEditorPage key={id} id={id} />
}

// Phiếu tạm: sửa tiếp (nếu có quyền tạo). Hoàn thành / Đã huỷ: chỉ xem.
export const Route = createFileRoute('/_authenticated/disposals/$id')({
  beforeLoad: requirePermission('stock-adjustment:read'),
  component: DisposalRoute,
})
