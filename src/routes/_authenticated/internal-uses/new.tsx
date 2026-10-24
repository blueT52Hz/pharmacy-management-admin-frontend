import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { InternalUseEditorPage } from '@/features/internal-uses/editor/internal-use-editor-page'

// Phiếu chỉ được tạo trên server khi bấm "Lưu tạm"/"Hoàn thành" lần đầu. ?copyFrom= = Sao chép phiếu.
export const Route = createFileRoute('/_authenticated/internal-uses/new')({
  beforeLoad: requirePermission('stock-adjustment:create'),
  validateSearch: z.object({ copyFrom: z.string().optional().catch(undefined) }),
  component: NewInternalUseRoute,
})

function NewInternalUseRoute() {
  const { copyFrom } = Route.useSearch()
  // key: sao chép phiếu khác → bản nháp làm lại từ đầu.
  return <InternalUseEditorPage key={copyFrom ?? 'new'} copyFrom={copyFrom} />
}
