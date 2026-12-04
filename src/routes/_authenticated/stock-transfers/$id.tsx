import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { TransferEditorPage } from '@/features/stock-transfers/editor/transfer-editor-page'

function TransferRoute() {
  const { id } = Route.useParams()
  // key: đổi phiếu → bản nháp cục bộ làm lại từ đầu.
  return <TransferEditorPage key={id} id={id} />
}

// Sửa phiếu chờ gửi hàng (BE) / nháp (mock). Phiếu không còn sửa được tự chuyển về danh sách và mở chi tiết.
export const Route = createFileRoute('/_authenticated/stock-transfers/$id')({
  beforeLoad: requirePermission('transfer:create'),
  component: TransferRoute,
})
