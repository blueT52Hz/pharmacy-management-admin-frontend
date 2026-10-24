import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { GoodsReceiptEditorPage } from '@/features/goods-receipts/editor/goods-receipt-editor-page'

export const Route = createFileRoute('/_authenticated/goods-receipts/$id')({
  beforeLoad: requirePermission('goods-receipt:read'),
  component: GoodsReceiptRoute,
})

function GoodsReceiptRoute() {
  const { id } = Route.useParams()
  return <GoodsReceiptEditorPage key={id} id={id} />
}
