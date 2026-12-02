import { PosHealthDrafts } from './pos-health-drafts'
import { PosHealthPanel } from './pos-health-panel'

/** Bệnh sử ở cột giỏ hàng POS: lịch sử của khách (nếu xem được) + khối khai bệnh sử trong đơn. */
export function PosHealthSection({ disabled }: { disabled?: boolean }) {
  return (
    <div className='space-y-2'>
      <PosHealthPanel />
      <PosHealthDrafts disabled={disabled} />
    </div>
  )
}
