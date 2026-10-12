import { useEffect } from 'react'
import { toast } from 'sonner'
import type { ApplicablePriceBook } from '@/api/contract'
import { useApplicablePriceBooks } from '@/api/hooks/use-price-books'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'

/**
 * Bảng giá đang chọn ở POS; undefined = Bảng giá chung.
 * Bảng không còn trong danh sách áp dụng (đổi chi nhánh, hết hiệu lực, bị tắt/xoá) → tự về Bảng giá chung.
 */
export function useSelectedPriceBook(): ApplicablePriceBook | undefined {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const priceBookId = useCartStore((s) => s.priceBookId)
  const setPriceBookId = useCartStore((s) => s.setPriceBookId)
  const { data: books, isSuccess } = useApplicablePriceBooks(branchId)
  const book = books?.find((b) => b.id === priceBookId)
  useEffect(() => {
    if (priceBookId && isSuccess && !book) {
      setPriceBookId(undefined)
      // Hook chạy ở nhiều component (giỏ, ô tìm, dialog) → id cố định để sonner chỉ hiện 1 toast.
      toast.warning('Bảng giá đã chọn không còn áp dụng — chuyển về Bảng giá chung', { id: 'price-book-reset' })
    }
  }, [priceBookId, isSuccess, book, setPriceBookId])
  return book
}
