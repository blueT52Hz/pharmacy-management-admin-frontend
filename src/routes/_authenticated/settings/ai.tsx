import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SettingsAi } from '@/features/settings/ai'

export const Route = createFileRoute('/_authenticated/settings/ai')({
  beforeLoad: requirePermission('system-setting:read'),
  component: SettingsAi,
})
