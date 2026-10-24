import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  drugBranchStockRowSchema, drugLotRowSchema, drugMovementRowSchema, paginatedSchema,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { beDrugBranchStock, beDrugLots } from './stock-be-api'

const movementPage = paginatedSchema(drugMovementRowSchema)
const KEY = 'drug-detail'

/**
 * Thẻ kho (mock) — chi nhánh nằm trong key: đổi chi nhánh phải tải lại. Chế độ BE (`stock` thật) tắt hook này:
 * thẻ kho dùng `StockMovementsList` (sổ kho cursor, `useStockLedger`).
 */
export function useDrugMovements(drugId: string, branchId: string | null, page: number) {
  return useQuery({
    queryKey: [KEY, drugId, 'movements', branchId, page],
    enabled: Boolean(branchId) && !isRealDomain('stock'),
    queryFn: async () =>
      movementPage.parse(
        (await api.get(`/drugs/${drugId}/movements`, { params: { branchId, page, pageSize: 10 } })).data
      ),
  })
}

/** Lô còn tồn của chi nhánh (FEFO). Chỉ tải khi tab Tồn kho thật sự mở. BE: `/stock/batches` kèm trạng thái lô. */
export function useDrugLots(drugId: string, branchId: string | null, enabled: boolean) {
  const real = isRealDomain('stock')
  return useQuery({
    queryKey: [KEY, drugId, 'lots', branchId, real],
    enabled: enabled && Boolean(branchId),
    queryFn: async () =>
      real
        ? beDrugLots(drugId, branchId!)
        : z.array(drugLotRowSchema).parse((await api.get(`/drugs/${drugId}/lots`, { params: { branchId } })).data),
  })
}

/** Tồn theo từng chi nhánh user được xem. BE: `/stock/products?productId` (thêm bán được, ngưỡng, dưới ngưỡng). */
export function useDrugStockByBranch(drugId: string) {
  const real = isRealDomain('stock')
  return useQuery({
    queryKey: [KEY, drugId, 'stock-by-branch', real],
    queryFn: async () =>
      real
        ? beDrugBranchStock(drugId)
        : z.array(drugBranchStockRowSchema).parse((await api.get(`/drugs/${drugId}/stock-by-branch`)).data),
  })
}
