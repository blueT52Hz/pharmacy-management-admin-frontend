import { useNavigate } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import {
  disposalStatusSchema,
  goodsReceiptStatusSchema,
  internalUseStatusSchema,
  purchaseReturnStatusSchema,
  stockCountStatusSchema,
  type DqgTransaction,
} from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { useBranchStore, useChainViewActive } from '@/stores/branch-store'

type Screen = NonNullable<DqgTransaction['docLink']>['screen']

/** Quyền xem màn đích; thiếu quyền thì mã chứng từ chỉ là chữ thường (màn đích cũng tự chặn 403). */
const SCREEN_PERMISSION = {
  sales_order: 'order:read',
  goods_receipt: 'goods-receipt:read',
  purchase_return: 'stock-adjustment:read',
  stock_count: 'stock-adjustment:read',
  disposal: 'stock-adjustment:read',
  internal_use: 'stock-adjustment:read',
  stock_transfer: 'transfer:read',
} as const satisfies Record<Screen, string>

type Props = {
  /** Chỉ cần mã hiển thị, nơi mở chứng từ và chi nhánh — nên màn khác (vd. Sổ kho) cũng dùng được. */
  tx: Pick<DqgTransaction, 'docCode' | 'docLink' | 'branchId' | 'branchName'>
  /** Gọi trước khi chuyển màn (vd. đóng dialog chi tiết). */
  onNavigate?: () => void
}

/**
 * Mã chứng từ ở Nhật ký liên thông: có `docLink` + đủ quyền thì bấm được → tự đổi sang chi nhánh của phiếu
 * rồi mở chi tiết chứng từ ở màn tương ứng. Đổi chi nhánh PHẢI làm trước navigate: bảng đích có effect
 * "đổi chi nhánh → đóng panel + xoá expand", đổi sau sẽ mất panel.
 */
export function DqgDocLink({ tx, onNavigate }: Props) {
  const navigate = useNavigate()
  const chainView = useChainViewActive()
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  // Gọi đủ 4 hook quyền ở đầu (không gọi hook có điều kiện).
  const can = {
    'order:read': useCan('order:read'),
    'goods-receipt:read': useCan('goods-receipt:read'),
    'stock-adjustment:read': useCan('stock-adjustment:read'),
    'transfer:read': useCan('transfer:read'),
  }
  const link = tx.docLink
  if (!link || !can[SCREEN_PERMISSION[link.screen]]) return <span className='font-medium'>{tx.docCode}</span>

  const open = () => {
    onNavigate?.()
    const sameBranch = selectedBranchId === tx.branchId
    if (chainView || !sameBranch) {
      const { selectBranch, exitChainView } = useBranchStore.getState()
      selectBranch(tx.branchId)
      exitChainView()
      const name = tx.branchName ?? ''
      toast.info(
        (sameBranch ? `Đã thoát chế độ Toàn chuỗi, xem ở chi nhánh ${name}` : `Đã chuyển sang chi nhánh ${name}`).trim()
      )
    }
    // Danh sách lọc theo ngày + mã + mọi trạng thái để phiếu (kể cả đã huỷ) chắc chắn nằm trong danh sách.
    const list = { expand: link.id, code: link.code, from: link.date, to: link.date }
    switch (link.screen) {
      case 'sales_order':
        return navigate({ to: '/sales-orders', search: { view: link.id } })
      case 'stock_transfer':
        return navigate({ to: '/stock-transfers', search: { view: link.id } })
      case 'goods_receipt':
        return navigate({ to: '/goods-receipts', search: { ...list, statuses: goodsReceiptStatusSchema.options } })
      case 'purchase_return':
        return navigate({ to: '/purchase-returns', search: { ...list, statuses: purchaseReturnStatusSchema.options } })
      case 'stock_count':
        return navigate({ to: '/stock-counts', search: { ...list, statuses: stockCountStatusSchema.options } })
      case 'disposal':
        return navigate({ to: '/disposals', search: { ...list, statuses: disposalStatusSchema.options } })
      case 'internal_use':
        return navigate({ to: '/internal-uses', search: { ...list, statuses: internalUseStatusSchema.options } })
    }
  }

  return (
    // Icon liên kết sau mã: báo hiệu mã bấm được để mở chứng từ (chữ thường không có icon = không có quyền/không có liên kết).
    <button
      type='button'
      title='Mở chi tiết chứng từ'
      className='text-primary inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline'
      onClick={open}
    >
      {tx.docCode}
      <ExternalLink className='size-3.5 shrink-0' aria-hidden />
    </button>
  )
}
