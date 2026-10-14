import { createFileRoute } from '@tanstack/react-router'
import { SettingsPurchase } from '@/features/settings/purchase'

export const Route = createFileRoute('/_authenticated/settings/purchase')({
  component: SettingsPurchase,
})
