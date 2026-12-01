import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SettingsSupport } from '@/features/settings/support'

// Xem và đổi ảnh QR chỉ dành cho người sửa được cấu hình hệ thống (mặc định: quản trị toàn hệ thống).
export const Route = createFileRoute('/_authenticated/settings/support')({
  beforeLoad: requirePermission('system-setting:update'),
  component: SettingsSupport,
})
