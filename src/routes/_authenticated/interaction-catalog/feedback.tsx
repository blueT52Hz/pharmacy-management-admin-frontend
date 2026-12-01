import { createFileRoute } from '@tanstack/react-router'
import { InteractionFeedback } from '@/features/interaction-catalog/feedback'

export const Route = createFileRoute('/_authenticated/interaction-catalog/feedback')({
  component: InteractionFeedback,
})
