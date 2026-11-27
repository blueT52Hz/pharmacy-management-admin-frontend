import { useLiveExpiryCounts } from '@/api/hooks/use-live-stock'
import { useGoodsReceipts } from '@/api/hooks/use-goods-receipts'
import { useInTransitStock } from '@/api/hooks/use-stock'
import { useStockCounts } from '@/api/hooks/use-stock-counts'
import { usePendingTransferCount } from '@/api/hooks/use-transfer-counts'
import type { BranchViewScope } from '@/hooks/use-branch-view-scope'
import { KpiCard } from '@/components/kpi-card'
import { isChainScope } from '../lib/dashboard-scope'
import { ScopeHeading } from './scope-heading'

/**
 * KPI vận hành theo phạm vi đang xem (chi nhánh hoặc Toàn chuỗi). Lấy từ tồn kho và phiếu, KHÔNG gọi /reports:
 * dược sĩ và thủ kho không có quyền xem báo cáo (handler trả 403), nhưng họ cần biết hôm nay có lô nào sắp hết hạn,
 * hàng nào đang tới. Toàn chuỗi: không gửi branchId (BE gộp mọi chi nhánh với ADMIN).
 */
export function Overview({ scope, label }: { scope: BranchViewScope; label: string }) {
  const { branchId } = scope
  const chain = isChainScope(scope)
  const opts = { enabled: scope.ready }
  // F8: đếm lô hết hạn / cận hạn từ BE (không dùng bản chụp lúc đăng nhập).
  const { expired, critical } = useLiveExpiryCounts(branchId, opts)
  const { data: inTransit = [] } = useInTransitStock(branchId, opts)
  const { data: pendingTransfers = 0 } = usePendingTransferCount(branchId, opts)
  // Chỉ cần tổng số phiếu tạm (mọi thời điểm) → pageSize 1, đọc total.
  const { data: draftReceipts } = useGoodsReceipts({ branchId, statuses: ['draft'], page: 1, pageSize: 1 }, opts)
  const { data: draftCounts } = useStockCounts({ branchId, statuses: ['draft'], page: 1, pageSize: 1 }, opts)

  // Toàn chuỗi: mọi dòng là 'incoming' (nhìn từ chi nhánh nhận) → tổng hàng đang đi đường của cả chuỗi.
  const incomingQty = inTransit
    .filter((r) => r.direction === 'incoming')
    .reduce((sum, r) => sum + r.qtyInBase, 0)

  // Phiếu chờ xử lý: nhập nháp chưa xác nhận, điều chuyển chờ duyệt hoặc chờ nhận, kiểm kê chưa chốt.
  const pending =
    (draftReceipts?.total ?? 0) +
    pendingTransfers +
    (draftCounts?.total ?? 0)

  return (
    <section className='space-y-2'>
      <ScopeHeading title='Vận hành' label={label} chain={chain} />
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
          label={chain ? 'Hàng đang đi đường' : 'Đang chuyển đến'}
          value={incomingQty}
          tone={incomingQty > 0 ? 'text-blue-600 dark:text-blue-400' : ''}
          note={chain ? 'Phiếu đã xuất chưa nhận, tính theo đơn vị gốc' : 'Tính theo đơn vị gốc'}
        />
        <KpiCard
          label='Phiếu chờ xử lý'
          value={pending}
          note='Nhập nháp, điều chuyển chờ duyệt/nhận, kiểm kê chưa chốt'
        />
      </div>
    </section>
  )
}
