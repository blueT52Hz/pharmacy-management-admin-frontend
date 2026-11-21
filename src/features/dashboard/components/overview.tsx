import { useLiveExpiryCounts } from '@/api/hooks/use-live-stock'
import { useGoodsReceipts } from '@/api/hooks/use-goods-receipts'
import { useInTransitStock } from '@/api/hooks/use-stock'
import { useStockCounts } from '@/api/hooks/use-stock-counts'
import { usePendingTransferCount } from '@/api/hooks/use-transfer-counts'
import { useBranchStore } from '@/stores/branch-store'
import { KpiCard } from '@/components/kpi-card'

/**
 * KPI vận hành của chi nhánh đang chọn. Lấy từ tồn kho và phiếu, KHÔNG gọi
 * /reports: dược sĩ và thủ kho không có quyền xem báo cáo (handler trả 403),
 * nhưng họ cần biết hôm nay có lô nào sắp hết hạn, hàng nào đang tới.
 */
export function Overview() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  // F8: đếm lô hết hạn / cận hạn từ BE (không dùng bản chụp lúc đăng nhập).
  const { expired, critical } = useLiveExpiryCounts(branchId)
  const { data: inTransit = [] } = useInTransitStock(branchId)
  const { data: pendingTransfers = 0 } = usePendingTransferCount(branchId)
  // Chỉ cần tổng số phiếu tạm (mọi thời điểm) → pageSize 1, đọc total.
  const { data: draftReceipts } = useGoodsReceipts({ branchId, statuses: ['draft'], page: 1, pageSize: 1 })
  const { data: draftCounts } = useStockCounts({ branchId, statuses: ['draft'], page: 1, pageSize: 1 })

  const incomingQty = inTransit
    .filter((r) => r.direction === 'incoming')
    .reduce((sum, r) => sum + r.qtyInBase, 0)

  // Phiếu chờ xử lý: nhập nháp chưa xác nhận, điều chuyển chờ duyệt hoặc chờ
  // nhận về chi nhánh này, kiểm kê chưa chốt.
  const pending =
    (draftReceipts?.total ?? 0) +
    pendingTransfers +
    (draftCounts?.total ?? 0)

  return (
    <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
      <KpiCard
        label='Lô cận hạn dưới 30 ngày'
        value={critical}
        tone={critical > 0 ? 'text-destructive' : ''}
      />
      <KpiCard
        label='Lô đã hết hạn'
        value={expired}
        tone={expired > 0 ? 'text-destructive' : ''}
        note={expired > 0 ? 'Cần tách khỏi quầy và lập phiếu huỷ' : undefined}
      />
      <KpiCard
        label='Đang chuyển đến'
        value={incomingQty}
        tone={incomingQty > 0 ? 'text-blue-600 dark:text-blue-400' : ''}
        note='Tính theo đơn vị gốc'
      />
      <KpiCard
        label='Phiếu chờ xử lý'
        value={pending}
        note='Nhập nháp, điều chuyển chờ duyệt/nhận, kiểm kê chưa chốt'
      />
    </div>
  )
}
