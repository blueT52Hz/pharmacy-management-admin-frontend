import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { PurchaseReturns } from '@/features/purchase-returns'
import { purchaseReturnsSearchSchema } from '@/features/purchase-returns/purchase-returns-search'

// Cần purchase_return:view; quyền ghi chặn ở handler (403) và ẩn nút ở UI.
export const Route = createFileRoute('/_authenticated/purchase-returns/')({
  beforeLoad: requirePermission('purchase_return:view'),
  component: PurchaseReturns,
  validateSearch: purchaseReturnsSearchSchema,
})
