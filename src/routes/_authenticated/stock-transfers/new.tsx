import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { TransferEditorPage } from '@/features/stock-transfers/editor/transfer-editor-page'

// Phiếu chỉ được tạo trên server khi bấm "Tạo phiếu" / "Lưu nháp".
export const Route = createFileRoute('/_authenticated/stock-transfers/new')({
  beforeLoad: requirePermission('transfer:create'),
  component: () => <TransferEditorPage />,
})
