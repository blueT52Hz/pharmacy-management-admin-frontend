import { useMatches } from '@tanstack/react-router'
import { CircleHelp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { findPageTour } from './guided-tour-registry'
import { useGuidedTour } from './guided-tour-provider'
import { selectVisibleSteps } from './guided-tour-visible-steps'

const LABEL = 'Hướng dẫn sử dụng trang này'

export function HelpTourButton({ className }: { className?: string }) {
  const routeIds = useMatches({ select: (ms) => ms.map((m) => m.routeId) })
  const { startTour } = useGuidedTour()
  const tour = findPageTour(routeIds)
  // Trang chưa có tour thì không hiện nút.
  if (!tour) return null

  const handleClick = () => {
    // Lọc tại thời điểm bấm: bước thiếu quyền / ẩn / bảng rỗng bị bỏ.
    const visible = selectVisibleSteps(tour.steps)
    if (visible.length === 0) {
      toast.info('Trang này chưa có hướng dẫn cho chế độ đang xem')
      return
    }
    startTour({ ...tour, steps: visible })
  }

  return (
    <Button variant='ghost' size='icon' className={className} aria-label={LABEL} title={LABEL} onClick={handleClick}>
      <CircleHelp />
    </Button>
  )
}
