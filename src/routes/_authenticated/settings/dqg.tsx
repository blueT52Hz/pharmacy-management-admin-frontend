import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SettingsDqg } from '@/features/settings/dqg'

export const Route = createFileRoute('/_authenticated/settings/dqg')({
  beforeLoad: requirePermission('system-setting:read'),
  component: SettingsDqg,
})
