import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  beProductStockSchema,
  beStockBatchViewSchema,
} from '@/api/adapters/be-stock-adapter'
import { isRealDomain } from '@/api/real-domains'
import { expiryStatus } from '@/lib/expiry'
import { sellableQtyByDrug } from '@/features/pos/lib/sellable-stock'
import { fetchAllBePages } from './be-fetch-all-pages'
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

export type LiveExpiryCounts = { expired: number; critical: number }

/**
 * F8: số lô hết hạn / cận hạn (≤ 30 ngày) còn tồn của chi nhánh — BE `GET /stock/reports/near-expiry` (đọc thẳng,
 * không qua store mock). Mock: đếm từ `useStock`.
 */
export function useLiveExpiryCounts(
  branchId: string | null | undefined
): LiveExpiryCounts {
  const be = isRealDomain('stock')
  const mock = useStock({ branchId: be ? null : branchId })
  const live = useQuery({
    queryKey: ['stock', 'live-expiry', branchId],
    enabled: be && Boolean(branchId),
    refetchInterval: LIVE_REFETCH_MS * 4,
    queryFn: () =>
      fetchAllBePages('/stock/reports/near-expiry', beStockBatchViewSchema, {
        branchId,
        days: 30,
      }),
  })
  const rows = be
    ? (live.data ?? [])
        .filter((b) => b.quantityOnHand > 0)
        .map((b) => b.expiryDate.slice(0, 10))
    : (mock.data ?? []).map((r) => r.lot.expDate)
  const statuses = rows.map((d) => expiryStatus(d))
  return {
    expired: statuses.filter((s) => s === 'expired').length,
    critical: statuses.filter((s) => s === 'critical').length,
  }
}
