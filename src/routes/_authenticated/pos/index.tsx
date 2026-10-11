import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Pos } from '@/features/pos'

// Màn hình bán hàng cần sales_order:sell; handler vẫn chặn 403 ở từng thao tác.
export const Route = createFileRoute('/_authenticated/pos/')({
  beforeLoad: requirePermission('sales_order:sell'),
  component: Pos,
})
