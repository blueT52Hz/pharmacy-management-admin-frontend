import { useGoodsReceipts } from '@/api/hooks/use-goods-receipts'
import { useStock, useInTransitStock } from '@/api/hooks/use-stock'
import { useStockCounts } from '@/api/hooks/use-stock-counts'
import { useStockTransfers } from '@/api/hooks/use-stock-transfers'
import { expiryStatus } from '@/lib/expiry'
import { useBranchStore } from '@/stores/branch-store'
import { KpiCard } from '@/components/kpi-card'

/**
 * KPI vận hành của chi nhánh đang chọn. Lấy từ tồn kho và phiếu, KHÔNG gọi
 * /reports: dược sĩ và thủ kho không có quyền xem báo cáo (handler trả 403),
 * nhưng họ cần biết hôm nay có lô nào sắp hết hạn, hàng nào đang tới.
 */
export function Overview() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: stock = [] } = useStock({ branchId })
  const { data: inTransit = [] } = useInTransitStock(branchId)
  const { data: transfers = [] } = useStockTransfers({ branchId })
  // Chỉ cần tổng số phiếu tạm (mọi thời điểm) → pageSize 1, đọc total.
  const { data: draftReceipts } = useGoodsReceipts({ branchId, statuses: ['draft'], page: 1, pageSize: 1 })
  const { data: draftCounts } = useStockCounts({ branchId, statuses: ['draft'], page: 1, pageSize: 1 })

  const statuses = stock.map((r) => expiryStatus(r.lot.expDate))
  const expired = statuses.filter((s) => s === 'expired').length
  // 'critical' = còn 1-30 ngày; lô đã hết hạn đếm riêng ở ô bên cạnh.
  const critical = statuses.filter((s) => s === 'critical').length
  const incomingQty = inTransit
    .filter((r) => r.direction === 'incoming')
    .reduce((sum, r) => sum + r.qtyInBase, 0)

  // Phiếu chờ xử lý: nhập nháp chưa xác nhận, điều chuyển chờ duyệt hoặc chờ
  // nhận về chi nhánh này, kiểm kê chưa chốt.
  const pending =
    (draftReceipts?.total ?? 0) +
    transfers.filter(
      (t) =>
        t.status === 'pending' ||
        (t.status === 'in_transit' && t.toBranchId === branchId)
    ).length +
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
