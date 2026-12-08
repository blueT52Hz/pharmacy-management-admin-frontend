import { createFileRoute } from '@tanstack/react-router'
import { GuidancePage } from '@/features/guidance'

/** Route CÔNG KHAI (ngoài `_authenticated`): khách quét QR trên hoá đơn, không cần đăng nhập. */
export const Route = createFileRoute('/(public)/guidance/$token')({
  component: GuidanceRoute,
})

function GuidanceRoute() {
  const { token } = Route.useParams()
  return <GuidancePage token={token} />
}
