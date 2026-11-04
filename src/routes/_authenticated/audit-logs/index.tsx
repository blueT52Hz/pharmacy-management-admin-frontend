import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { AuditLogs } from '@/features/audit-logs'

// Key phải khớp searchKey trong features/audit-logs/components/audit-logs-{be-,}table.tsx,
// nếu không useTableUrlState không đọc được filter từ URL (refresh sẽ mất lọc).
const searchSchema = z.object({
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
  filter: z.string().optional(),
  entityType: z.string().optional(),
  action: z.string().optional(),
  branchIds: z.array(z.string()).optional(),
  // Chỉ chế độ BE (mock bỏ qua): 1 chi nhánh + khoảng ngày YYYY-MM-DD. `action` cũ
  // deactivate|activate|override vẫn hợp lệ, bảng BE quy về STATUS_CHANGE.
  branchId: z.string().optional(),
  // Chế độ BE: tìm trên nhãn đối tượng, lý do, mã chứng từ (`search` của BE, audit v2.1 — cần khoảng ngày ≤ 90).
  q: z.string().optional(),
  // Audit v2.1: lọc nhiều mã sự kiện (≤ 20) và mức nghiêm trọng tối thiểu ('0' | '1' | '2').
  event: z.array(z.string()).optional(),
  severity: z.string().optional(),
  // Người thực hiện (BE `actorId`) — ô chọn phụ thuộc chi nhánh đang lọc.
  actorId: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
})

// Cần audit-log:read: chặn ở route, ở UI và ở handler (403).
export const Route = createFileRoute('/_authenticated/audit-logs/')({
  beforeLoad: requirePermission('audit-log:read'),
  component: AuditLogs,
  validateSearch: searchSchema,
})
