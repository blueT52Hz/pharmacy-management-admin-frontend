import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { DisposalEditorPage } from '@/features/disposals/editor/disposal-editor-page'

// Phiếu chỉ được tạo trên server khi bấm "Lưu tạm"/"Hoàn thành" lần đầu. ?copyFrom= = Sao chép phiếu.
export const Route = createFileRoute('/_authenticated/disposals/new')({
  beforeLoad: requirePermission('stock-adjustment:create'),
  validateSearch: z.object({ copyFrom: z.string().optional().catch(undefined) }),
  component: NewDisposalRoute,
})

function NewDisposalRoute() {
  const { copyFrom } = Route.useSearch()
  // key: sao chép phiếu khác → bản nháp làm lại từ đầu.
  return <DisposalEditorPage key={copyFrom ?? 'new'} copyFrom={copyFrom} />
}
