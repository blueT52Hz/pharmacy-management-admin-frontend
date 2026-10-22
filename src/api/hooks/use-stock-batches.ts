import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { stockRowSchema, type BatchStatus, type BeBatchStatusChange, type StockBatchRow } from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useAuthStore } from '@/stores/auth-store'
import {
  beFetchBranchBatches, beGetBatch, beGetBatchRaw, beListProductStock, beMovementsPage, beNearExpiry,
  beRecallBatch, beSetBatchStatus, type BeMovementsFilter, type BeProductStockParams,
} from './stock-be-api'

/**
 * Hook tồn kho cho màn BE (đợt 5). Key BE bắt đầu `['stock','be',…]` → mọi `invalidateQueries(['stock'])` sẵn có
 * (phiếu nhập, POS mock…) làm mới luôn màn BE. `useStock` (`/api/stock`) vẫn luôn đọc store mock, không đổi.
 */

/** main.tsx có mutations.onError toàn cục bật toast; caller tự toast lỗi BE nên tắt. */
const handledByCaller = () => {}

/**
 * Bảng tồn theo lô của màn `/stock`. Mock: `/stock` như `useStock` (`inStockOnly` bỏ qua, mock chỉ có lô còn tồn).
 * BE: toàn bộ lô của chi nhánh (fetch-all) — bảng lọc/sắp/phân trang phía client như cũ.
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

/** Chi tiết 1 lô BE (dialog chi tiết). Chỉ chạy ở chế độ BE. */
export function useStockBatch(id: string | null | undefined) {
  return useQuery<StockBatchRow>({
    queryKey: ['stock', 'be', 'batch', id],
    enabled: isRealDomain('stock') && Boolean(id),
    queryFn: () => beGetBatch(id!),
  })
}

/** Tab Theo hàng: phân trang server. */
export function useProductStock(params: BeProductStockParams) {
  return useQuery({
    queryKey: ['stock', 'be', 'products', params],
    enabled: isRealDomain('stock') && Boolean(params.branchId),
    // Giữ dữ liệu cũ khi chuyển trang; KHÔNG giữ khi đổi chi nhánh/từ khoá (tránh hiện tồn chi nhánh khác).
    placeholderData: (prev, prevQuery) => {
      const old = prevQuery?.queryKey[3] as BeProductStockParams | undefined
      return old && old.branchId === params.branchId && old.search === params.search ? prev : undefined
    },
    queryFn: () => beListProductStock(params),
  })
}

/** Sổ kho cursor ("Xem thêm"). Đổi bộ lọc/chi nhánh nằm trong key → danh sách tự reset về trang đầu. */
export function useStockLedger(filter: BeMovementsFilter) {
  return useInfiniteQuery({
    queryKey: ['stock', 'be', 'movements', filter],
    enabled: isRealDomain('stock'),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => beMovementsPage(filter, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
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
