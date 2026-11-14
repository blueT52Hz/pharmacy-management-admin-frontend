import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { StaffReportPage } from '@/features/staff-report'

// BE `GET /reports/staff` cần `report:read` (ADMIN + PM; PM chỉ chi nhánh mình).
export const Route = createFileRoute('/_authenticated/staff-report/')({
  beforeLoad: requirePermission('report:read'),
  component: StaffReportPage,
})
