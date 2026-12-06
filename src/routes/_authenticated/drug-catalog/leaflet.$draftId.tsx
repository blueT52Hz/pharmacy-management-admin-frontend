import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { LeafletReviewPage } from '@/features/drugs/leaflet/review/leaflet-review-page'

// Đối chiếu file gốc tờ HDSD với bản text, đánh giá và duyệt.
export const Route = createFileRoute('/_authenticated/drug-catalog/leaflet/$draftId')({
  beforeLoad: requirePermission('product:read'),
  component: LeafletReviewRoute,
})

function LeafletReviewRoute() {
  const { draftId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <LeafletReviewPage
      key={draftId}
      draftId={draftId}
      onContinueToForm={(id) => void navigate({ to: '/drug-catalog', search: { leafletForm: id } })}
      onBack={() => void navigate({ to: '/drug-catalog', search: { leafletDrafts: true } })}
    />
  )
}
