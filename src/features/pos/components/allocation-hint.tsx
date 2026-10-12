import type { AllocationPreview } from '@/api/contract'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import { ExpiryBadge } from '@/components/expiry-badge'

type Props = {
  /** undefined: chưa có kết quả cho dòng này (đang tính). */
  preview?: AllocationPreview
  /** Đổi số lượng đơn vị gốc ra chuỗi người đọc được ("2 hộp 3 vỉ"). */
  formatQty: (baseQty: number) => string
}

/**
 * Cho người bán THẤY lô FEFO sẽ rút. FEFO tự chọn nên người bán không bấm chọn
 * lô — nhưng ẩn đi thì thành hộp đen: không ai biết đang bán lô cận hạn nào,
 * và khi thu hồi lô thì không ai tin được con số.
 */
export function AllocationHint({ preview, formatQty }: Props) {
  if (!preview) {
    return (
      <p className='text-muted-foreground text-xs'>Đang tính lô sẽ xuất...</p>
    )
  }

  if (preview.shortfall > 0) {
    return (
      <p className='text-destructive text-xs font-medium'>
        Chỉ còn {formatQty(preview.availableQty)}, thiếu{' '}
        {formatQty(preview.shortfall)} (chưa tính lô hết hạn)
      </p>
    )
  }

  // allocations đã theo thứ tự FEFO nên lô đầu là lô cận hạn nhất.
  const nearest = preview.allocations[0]
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs')}>
      <span className='text-muted-foreground'>
        Lấy từ:{' '}
        {preview.allocations.map((a, i) => (
          <span key={a.lotId}>
            {i > 0 && ' → '}
            <span className='text-foreground font-mono'>{formatLotNumber(a.lotNumber)}</span> (
            {/* Hàng không theo lô: HSD canh gác, không in "HSD —". */}
            {!isNoExpiry(a.expDate) && `HSD ${formatIsoDate(a.expDate)}, `}
            {formatQty(a.qtyInBase)})
          </span>
        ))}
      </span>
      {nearest && <ExpiryBadge expDate={nearest.expDate} />}
    </div>
  )
}
