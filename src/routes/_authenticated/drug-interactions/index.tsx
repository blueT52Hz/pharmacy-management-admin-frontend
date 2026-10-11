import { createFileRoute } from '@tanstack/react-router'
import { redirectSuperAdmin } from '@/lib/require-permission'
import { DrugInteractions } from '@/features/drug-interactions'

// Mọi vai nghiệp vụ vào được: đây là công cụ tra cứu, không phải thao tác bán.
// Superadmin chỉ quản trị nên bị chuyển về trang Người dùng.
export const Route = createFileRoute('/_authenticated/drug-interactions/')({
  beforeLoad: redirectSuperAdmin,
  component: DrugInteractions,
})
