import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { OcrStatsPage } from '@/features/ocr-stats'

export const Route = createFileRoute('/_authenticated/ocr-stats/')({
  beforeLoad: requirePermission('ocr-usage:read'),
  component: OcrStatsPage,
})
