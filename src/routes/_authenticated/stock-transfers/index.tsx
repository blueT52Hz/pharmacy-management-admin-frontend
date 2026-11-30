import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { StockTransfers } from '@/features/stock-transfers'

// Cần transfer:read để vào; mỗi thao tác chặn ở handler (403) và ẩn menu ở UI
// bằng chung @/lib/transfer-permissions. Bảng lọc ở client; `view` = id phiếu cần mở ngay (từ Nhật ký liên thông).
export const Route = createFileRoute('/_authenticated/stock-transfers/')({
  beforeLoad: requirePermission('transfer:read'),
  component: StockTransfers,
  validateSearch: z.object({ view: z.string().optional().catch(undefined) }),
})
