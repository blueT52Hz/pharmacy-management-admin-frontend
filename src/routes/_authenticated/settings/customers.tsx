import { createFileRoute } from '@tanstack/react-router'
import { SettingsCustomers } from '@/features/settings/customers'

export const Route = createFileRoute('/_authenticated/settings/customers')({
  component: SettingsCustomers,
})
