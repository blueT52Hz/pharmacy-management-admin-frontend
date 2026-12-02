import type { AllocationPreview } from '@/api/contract'

type Props = {
  /** undefined: chưa có kết quả cho dòng này (đang tính). */
  preview?: AllocationPreview
  /** Đổi số lượng đơn vị gốc ra chuỗi người đọc được ("2 hộp 3 vỉ"). */
  formatQty: (baseQty: number) => string
}

/**
 * Chỉ báo vấn đề của dòng hàng: đang tính lô xuất, hoặc thiếu tồn. FEFO vẫn tự chọn lô ở BE;
 * khi đủ hàng thì không hiện gì (không còn dòng "Lấy từ: <lô> (HSD ...)").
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

  return null
}
