import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { EndOfDayReportPage } from '@/features/end-of-day-report'

// BE `GET /reports/end-of-day` cần `report:read` (ADMIN + PM; PM chỉ chi nhánh mình).
export const Route = createFileRoute('/_authenticated/end-of-day-report/')({
  beforeLoad: requirePermission('report:read'),
  component: EndOfDayReportPage,
})
