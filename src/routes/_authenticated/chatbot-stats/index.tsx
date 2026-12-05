import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { ChatbotStatsPage } from '@/features/chatbot-stats'

export const Route = createFileRoute('/_authenticated/chatbot-stats/')({
  beforeLoad: requirePermission('assistant-usage:read'),
  component: ChatbotStatsPage,
})
