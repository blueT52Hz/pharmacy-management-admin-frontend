import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { GoodsReceiptEditorPage } from '@/features/goods-receipts/editor/goods-receipt-editor-page'

// Phiếu chỉ tạo trên server khi bấm "Lưu tạm"/"Hoàn thành". ?copyFrom = Sao chép; ?drugIds=a,b = điền sẵn hàng.
export const Route = createFileRoute('/_authenticated/goods-receipts/new')({
  beforeLoad: requirePermission('goods-receipt:create'),
  validateSearch: z.object({
    copyFrom: z.string().optional().catch(undefined),
    drugIds: z.string().optional().catch(undefined),
  }),
  component: NewGoodsReceiptRoute,
})

function NewGoodsReceiptRoute() {
  const { copyFrom, drugIds } = Route.useSearch()
  return <GoodsReceiptEditorPage key={`${copyFrom ?? ''}|${drugIds ?? ''}`} copyFrom={copyFrom} drugIds={drugIds} />
}
