import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SettingsOcr } from '@/features/settings/ocr'

export const Route = createFileRoute('/_authenticated/settings/ocr')({
  beforeLoad: requirePermission('system-setting:read'),
  component: SettingsOcr,
})
