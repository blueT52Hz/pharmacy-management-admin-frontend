import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { beProductStockSchema } from '@/api/adapters/be-stock-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { expiryStatus } from '@/lib/expiry'
import { sellableQtyByDrug } from '@/features/pos/lib/sellable-stock'
import { fetchAllBePages } from './be-fetch-all-pages'
import type { ListScopeOpts } from './list-scope'
import { useStock } from './use-stock'

/** Tồn đổi liên tục (quầy khác bán, phiếu nhập/chuyển) → tự đọc lại định kỳ và khi quay lại tab. */
const LIVE_REFETCH_MS = 30_000

export type LiveStockByDrug = {
  /** Bán được (đơn vị gốc): lô khả dụng, còn hạn, trừ phần đang giữ cho đơn chờ thu. */
  sellable: Map<string, number>
  /** Tồn thực (mọi lô). */
  onHand: Map<string, number>
}

/**
 * F8 (20/11): tồn theo hàng của MỘT chi nhánh đọc THẲNG BE (`GET /stock/products`) khi domain `stock` thật — thay
 * bản chụp trong store mock lúc đăng nhập (máy khác bán / nhập thì không thấy tới khi F5). Mock: giữ `useStock`.
 */
export function useLiveStockByDrug(branchId: string | null | undefined): {
  data: LiveStockByDrug | undefined
  isLoading: boolean
} {
  const be = isRealDomain('stock')
  const mock = useStock({ branchId: be ? null : branchId })
  const live = useQuery({
    queryKey: ['stock', 'live', branchId],
    enabled: be && Boolean(branchId),
    refetchInterval: LIVE_REFETCH_MS,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<LiveStockByDrug> => {
      const rows = await fetchAllBePages(
        '/stock/products',
        beProductStockSchema,
        { branchId }
      )
      return {
        sellable: new Map(
          rows.map((r) => [r.productId, Math.max(r.sellable, 0)])
        ),
        onHand: new Map(rows.map((r) => [r.productId, r.onHand])),
      }
    },
  })
  const mockData = useMemo<LiveStockByDrug | undefined>(() => {
    if (be || !mock.data) return undefined
    const onHand = new Map<string, number>()
    for (const r of mock.data)
      onHand.set(r.drugId, (onHand.get(r.drugId) ?? 0) + r.qtyOnHand)
    return { sellable: sellableQtyByDrug(mock.data), onHand }
  }, [be, mock.data])
  return be
    ? { data: live.data, isLoading: live.isLoading }
    : { data: mockData, isLoading: mock.isLoading }
}

/** Số lô hết hạn / cận hạn của một chi nhánh (dòng `byBranch`). */
export type ExpiryBranchCount = { branchId: string; branchName: string; expired: number; critical: number }

export type LiveExpiryCounts = {
  expired: number
  critical: number
  /** Theo từng chi nhánh (chỉ chi nhánh có lô trong khoảng). Mock: rỗng. */
  byBranch: ExpiryBranchCount[]
}

const expirySummarySchema = z.object({
  expired: z.number(),
  expiring: z.number(),
  byBranch: z.array(
    z.object({ branchId: z.string(), branchName: z.string(), expired: z.number(), expiring: z.number() })
  ),
})

/**
 * F8: số lô hết hạn / cận hạn (≤ 30 ngày) còn tồn — BE `GET /stock/reports/expiry-summary` (đếm ở SQL, một request,
 * có `byBranch`). `branchId` null + `enabled` = toàn chuỗi (ADMIN). Mock: đếm từ `useStock` của một chi nhánh.
 */
export function useLiveExpiryCounts(
  branchId: string | null | undefined,
  opts?: ListScopeOpts
): LiveExpiryCounts {
  const be = isRealDomain('stock')
  const mock = useStock({ branchId: be ? null : branchId })
  const live = useQuery({
    queryKey: ['stock', 'live-expiry', branchId ?? null],
    enabled: be && (opts?.enabled ?? Boolean(branchId)),
    refetchInterval: LIVE_REFETCH_MS * 4,
    queryFn: async () =>
      expirySummarySchema.parse(
        (await api.get('/stock/reports/expiry-summary', { params: { branchId: branchId ?? undefined, days: 30 } }))
          .data
      ),
  })
  if (be) {
    const d = live.data
    return {
      expired: d?.expired ?? 0,
      critical: d?.expiring ?? 0,
      byBranch: (d?.byBranch ?? []).map((r) => ({
        branchId: r.branchId,
        branchName: r.branchName,
        expired: r.expired,
        critical: r.expiring,
      })),
    }
  }
  const statuses = (mock.data ?? []).map((r) => expiryStatus(r.lot.expDate))
  return {
    expired: statuses.filter((s) => s === 'expired').length,
    critical: statuses.filter((s) => s === 'critical').length,
    byBranch: [],
  }
}
