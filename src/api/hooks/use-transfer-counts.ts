import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { stockTransferDetailSchema } from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import type { ListScopeOpts } from './list-scope'
import { beCountTransfers } from './transfers-be-api'

const listSchema = z.array(stockTransferDetailSchema)

/**
 * Số phiếu điều chuyển chờ xử lý của chi nhánh (ô dashboard): phiếu `pending` (cả hai chiều) + phiếu
 * `in_transit` chi nhánh là bên nhận. BE: chỉ đọc `total` (3 request limit=1), không tải chi tiết từng phiếu.
 * Key nằm dưới ['stock-transfers'] nên mọi mutation điều chuyển tự làm mới.
 * `branchId` null + `enabled` = toàn chuỗi (ADMIN): mọi phiếu `pending` + `in_transit`, mỗi phiếu một lần.
 */
export function usePendingTransferCount(branchId: string | null | undefined, opts?: ListScopeOpts) {
  return useQuery<number>({
    queryKey: ['stock-transfers', 'pending-count', branchId ?? null],
    enabled: opts?.enabled ?? Boolean(branchId),
    queryFn: async () => {
      if (!branchId) {
        if (isRealDomain('stock-transfer')) {
          const counts = await Promise.all([
            beCountTransfers({ status: 'pending' }),
            beCountTransfers({ status: 'in_transit' }),
          ])
          return counts.reduce((a, b) => a + b, 0)
        }
        const all = listSchema.parse((await api.get('/stock-transfers')).data)
        return all.filter((t) => t.status === 'pending' || t.status === 'in_transit').length
      }
      const id = branchId
      if (isRealDomain('stock-transfer')) {
        const counts = await Promise.all([
          beCountTransfers({ status: 'pending', fromBranchId: id }),
          beCountTransfers({ status: 'pending', toBranchId: id }),
          beCountTransfers({ status: 'in_transit', toBranchId: id }),
        ])
        return counts.reduce((a, b) => a + b, 0)
      }
      const all = listSchema.parse((await api.get('/stock-transfers', { params: { branchId: id } })).data)
      return all.filter((t) => t.status === 'pending' || (t.status === 'in_transit' && t.toBranchId === id)).length
    },
  })
}
