import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema, stockRowSchema, type BatchStatus, type BeBatchStatusChange, type StockBatchRow } from '@/api/contract'
import { beStockBatchViewSchema } from '@/api/adapters/be-stock-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useAuthStore } from '@/stores/auth-store'
import {
  beFetchBranchBatches, beGetBatchRaw, beMovementsPage, beNearExpiry, beProductOnHand,
  beRecallBatch, beSetBatchStatus, type BeMovementsFilter,
} from './stock-be-api'

/**
 * Hook tồn kho cho màn BE (đợt 5). Key BE bắt đầu `['stock','be',…]` → mọi `invalidateQueries(['stock'])` sẵn có
 * (phiếu nhập, POS mock…) làm mới luôn màn BE. `useStock` (`/api/stock`) vẫn luôn đọc store mock, không đổi.
 */

/** main.tsx có mutations.onError toàn cục bật toast; caller tự toast lỗi BE nên tắt. */
const handledByCaller = () => {}

/**
 * Toàn bộ lô của một chi nhánh (chọn lô ở phiếu xuất hủy/trả hàng nhập…). Mock: `/stock` như `useStock`
 * (`inStockOnly` bỏ qua, mock chỉ có lô còn tồn). BE: fetch-all lô của chi nhánh.
 */
export function useStockScreenRows(params: { branchId: string | null | undefined; inStockOnly: boolean }) {
  const { branchId, inStockOnly } = params
  const real = isRealDomain('stock')
  return useQuery<StockBatchRow[]>({
    queryKey: real ? ['stock', 'be', 'batches', branchId, inStockOnly] : ['stock', 'screen', branchId],
    enabled: Boolean(branchId),
    queryFn: async () =>
      real
        ? beFetchBranchBatches({ branchId: branchId!, inStockOnly })
        : z.array(stockRowSchema).parse((await api.get('/stock', { params: { branchId } })).data),
  })
}

export interface BatchesPageQuery {
  page: number
  limit: number
  /** Chi nhánh; bỏ trống = mọi chi nhánh trong phạm vi (ADMIN), PM bị BE ép về chi nhánh mình. */
  branchId?: string
  /** Tìm trong số lô, tên hàng, mã hàng (không phân biệt hoa thường). */
  search?: string
  status?: BatchStatus
  /** false = gồm cả lô đã hết tồn. BE mặc định true. */
  inStockOnly: boolean
  /** HSD ≤ hôm nay + N ngày (gồm cả lô đã hết hạn). */
  expiringWithinDays?: number
}

/**
 * Màn "Lô hàng": `GET /stock/batches` phân trang ở server, BE sắp HSD tăng dần (lô gần hết hạn lên trước). Key bắt đầu
 * `['stock','be',…]` nên đổi trạng thái/thu hồi lô (invalidate `['stock']`) tự làm mới bảng.
 */
export function useBatchesPage(q: BatchesPageQuery) {
  return useQuery({
    queryKey: ['stock', 'be', 'batches-page', q],
    enabled: isRealDomain('stock'),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      bePageSchema(beStockBatchViewSchema).parse(
        (
          await api.get('/stock/batches', {
            signal,
            params: {
              page: q.page,
              limit: q.limit,
              branchId: q.branchId || undefined,
              search: q.search?.trim() || undefined,
              status: q.status,
              inStockOnly: q.inStockOnly,
              expiringWithinDays: q.expiringWithinDays,
            },
          })
        ).data
      ),
  })
}

/**
 * Sổ kho cursor ("Xem thêm"). Đổi bộ lọc/chi nhánh nằm trong key → danh sách tự reset về trang đầu.
 * `withOnHand` (cần `branchId` + `productId`): trang đầu lấy kèm tồn hiện tại của hàng (`onHand`), cùng lúc với sổ
 * → refetch/invalidate luôn làm mới cả hai, để dựng "Tồn thuốc sau" (`withProductBalance`).
 */
export function useStockLedger(filter: BeMovementsFilter, opts: { withOnHand?: boolean } = {}) {
  const withOnHand = !!opts.withOnHand && !!filter.branchId && !!filter.productId
  return useInfiniteQuery({
    queryKey: ['stock', 'be', 'movements', filter, withOnHand],
    enabled: isRealDomain('stock'),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      if (!withOnHand || pageParam) return { ...(await beMovementsPage(filter, pageParam)), onHand: undefined }
      const [page, onHand] = await Promise.all([
        beMovementsPage(filter),
        beProductOnHand(filter.branchId!, filter.productId!),
      ])
      return { ...page, onHand }
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}

/**
 * "Tồn thuốc sau" từng dòng sổ kho của MỘT hàng tại MỘT chi nhánh, suy ngược từ tồn hiện tại: dòng mới nhất = tồn
 * hiện tại, dòng cũ hơn = tồn sau dòng kế mới hơn − SL của dòng đó. Chỉ đúng khi danh sách là dãy LIỀN từ bút toán mới
 * nhất (không lọc loại/chứng từ/đến ngày, không lọc lô) — nơi gọi tự đảm bảo.
 */
export function withProductBalance<T extends { qtyDelta: number }>(rows: T[], onHand: number): (T & { productBalanceAfter: number })[] {
  let running = onHand
  return rows.map((r) => {
    const productBalanceAfter = running
    running -= r.qtyDelta
    return { ...r, productBalanceAfter }
  })
}

/** Cảnh báo cận hạn dashboard (BE): `limit` dòng đầu + `total`. Mock dùng `useStock` nên không bật ở đây. */
export function useNearExpiryAlerts(branchId: string | null | undefined, days = 90, limit = 10) {
  return useQuery({
    queryKey: ['stock', 'be', 'near-expiry', branchId, days, limit],
    enabled: isRealDomain('stock') && Boolean(branchId),
    queryFn: () => beNearExpiry({ branchId: branchId!, days, limit }),
  })
}

/** Làm mới mọi thứ đọc tồn/lô sau khi đổi trạng thái. */
function useInvalidateStock() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      ['stock', 'drug-detail', 'drugs', 'lots'].map((k) => qc.invalidateQueries({ queryKey: [k] }))
    )
}

/**
 * Đưa kết quả đổi trạng thái vào store mock (POS/màn mock thấy ngay) TRƯỚC khi invalidate. Import lười để mock
 * không vào bundle đường BE chính. Lỗi chỉ cảnh báo: BE đã ghi xong, không được làm mutation reject.
 */
async function replayToMockStore(changes: BeBatchStatusChange[]) {
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-batch-status')
    mod.applyBeBatchStatusToStore(changes, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được trạng thái lô BE vào store mock', error)
  }
}

export interface SetBatchStatusInput {
  id: string
  status: BatchStatus
  reason?: string
  productId: string
  batchNumber: string
}

/**
 * Khoá/mở/thu hồi 1 lô. PATCH không trả số lượng → mở khoá thì GET lô lấy `availableQuantity` (đích tồn mock).
 * Lỗi BE (1002/1006/1600/1712) ném nguyên cho caller toast.
 */
export function useSetBatchStatus() {
  const invalidate = useInvalidateStock()
  return useMutation({
    mutationFn: async (input: SetBatchStatusInput) => {
      const reason = input.reason?.trim()
      const result = await beSetBatchStatus(input.id, { status: input.status, reason: reason || undefined })
      const change: BeBatchStatusChange = {
        batchId: result.id, branchId: result.branchId, productId: input.productId,
        batchNumber: input.batchNumber, status: result.status,
      }
      if (result.status === 'AVAILABLE') {
        try {
          const raw = await beGetBatchRaw(input.id)
          change.availableQuantity = raw.availableQuantity
          change.expiryDate = raw.expiryDate
          change.manufacturingDate = raw.manufacturingDate
        } catch (error) {
          console.warn('[stock-bridge] không đọc được lô sau khi mở khoá', error)
        }
      }
      await replayToMockStore([change])
      return result
    },
    onSuccess: () => { void invalidate() },
    onError: handledByCaller,
  })
}

export interface RecallBatchInput {
  productId: string
  batchNumber: string
  status: Exclude<BatchStatus, 'AVAILABLE'>
  reason: string
}

/** Thu hồi/cách ly theo số lô trong phạm vi vai trò. Trả `{affected, batches}`; mỗi lô bị nâng mức → tồn mock = 0. */
export function useRecallBatch() {
  const invalidate = useInvalidateStock()
  return useMutation({
    mutationFn: async (input: RecallBatchInput) => {
      const result = await beRecallBatch({ ...input, reason: input.reason.trim() })
      await replayToMockStore(
        result.batches.map((b) => ({
          batchId: b.id, branchId: b.branchId, productId: input.productId,
          batchNumber: input.batchNumber, status: input.status,
        }))
      )
      return result
    },
    onSuccess: () => { void invalidate() },
    onError: handledByCaller,
  })
}
