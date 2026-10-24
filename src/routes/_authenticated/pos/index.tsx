import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Pos } from '@/features/pos'

// Màn hình bán hàng cần order:create; handler vẫn chặn 403 ở từng thao tác.
export const Route = createFileRoute('/_authenticated/pos/')({
  beforeLoad: requirePermission('order:create'),
  component: Pos,
})
