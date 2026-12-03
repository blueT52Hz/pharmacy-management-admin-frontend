import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SettingsPayment } from '@/features/settings/payment'

export const Route = createFileRoute('/_authenticated/settings/payment')({
  beforeLoad: requirePermission('system-setting:read'),
  component: SettingsPayment,
})
