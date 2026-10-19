import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { PurchaseReturnEditorPage } from '@/features/purchase-returns/editor/purchase-return-editor-page'

// Phiếu chỉ tạo trên server khi "Lưu tạm"/"Hoàn thành" lần đầu. ?receiptId= trả theo phiếu nhập; ?copyFrom= sao chép.
export const Route = createFileRoute('/_authenticated/purchase-returns/new')({
  beforeLoad: requirePermission('stock-adjustment:create'),
  validateSearch: z.object({
    receiptId: z.string().optional().catch(undefined),
    copyFrom: z.string().optional().catch(undefined),
  }),
  component: NewPurchaseReturnRoute,
})

function NewPurchaseReturnRoute() {
  const { receiptId, copyFrom } = Route.useSearch()
  // key: đổi phiếu nhập gốc / phiếu sao chép → bản nháp làm lại từ đầu.
  return <PurchaseReturnEditorPage key={`${receiptId ?? ''}|${copyFrom ?? ''}`} receiptId={receiptId} copyFrom={copyFrom} />
}
