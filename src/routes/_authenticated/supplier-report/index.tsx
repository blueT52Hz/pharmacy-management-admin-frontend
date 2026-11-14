import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SupplierReportPage } from '@/features/supplier-report'

// BE `GET /reports/supplier` cần `report:read`; cột công nợ cần thêm `supplier-debt:read` (thiếu → BE trả null).
export const Route = createFileRoute('/_authenticated/supplier-report/')({
  beforeLoad: requirePermission('report:read'),
  component: SupplierReportPage,
})
