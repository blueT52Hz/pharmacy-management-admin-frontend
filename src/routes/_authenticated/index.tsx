import { createFileRoute } from '@tanstack/react-router'
import { redirectSuperAdmin } from '@/lib/require-permission'
import { Dashboard } from '@/features/dashboard'

// Trang mặc định sau đăng nhập: superadmin không có nghiệp vụ → sang Người dùng.
export const Route = createFileRoute('/_authenticated/')({
  beforeLoad: redirectSuperAdmin,
  component: Dashboard,
})
