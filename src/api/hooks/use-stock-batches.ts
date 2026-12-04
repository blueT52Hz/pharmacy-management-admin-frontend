import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema, stockRowSchema, type BatchStatus, type BeBatchStatusChange, type StockBatchRow } from '@/api/contract'
import { beStockBatchViewSchema } from '@/api/adapters/be-stock-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useAuthStore } from '@/stores/auth-store'
import {
  beFetchBranchBatches, beGetBatchRaw, beLedgerDocumentDetail, beLedgerDocumentsPage, beMovementsPage, beNearExpiry,
  beRecallBatch, beSetBatchStatus, type BeLedgerDocumentKey, type BeLedgerDocumentsFilter, type BeMovementsFilter,
} from './stock-be-api'
import type { ListScopeOpts } from './list-scope'

/**
 * Hook tồn kho cho màn BE (đợt 5). Key BE bắt đầu `['stock','be',…]` → mọi `invalidateQueries(['stock'])` sẵn có
 * (phiếu nhập, POS mock…) làm mới luôn màn BE. `useStock` (`/api/stock`) vẫn luôn đọc store mock, không đổi.
 */

/** main.tsx có mutations.onError toàn cục bật toast; caller tự toast lỗi BE nên tắt. */
const handledByCaller = () => {}

/**
 * Toàn bộ lô của một chi nhánh (chọn lô ở phiếu xuất huỷ/trả hàng nhập…). Mock: `/stock` như `useStock`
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
 * F23 (20/11): "Tồn thuốc sau" lấy thẳng `productBalanceAfter` của BE (B5) — trước FE suy ngược từ tồn hiện tại đọc ở
 * request riêng nên có thể lệch nếu có giao dịch đúng lúc tải, và phải tắt khi lọc lô / loại / chứng từ / đến ngày.
 */
export function useStockLedger(filter: BeMovementsFilter) {
  return useInfiniteQuery({
    queryKey: ['stock', 'be', 'movements', filter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => beMovementsPage(filter, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}

/** Sổ kho gom theo phiếu (mỗi phiếu một dòng), "Xem thêm" theo `nextCursor`. */
export function useStockLedgerDocuments(filter: BeLedgerDocumentsFilter) {
  return useInfiniteQuery({
    queryKey: ['stock', 'be', 'movement-documents', filter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => beLedgerDocumentsPage(filter, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}

/** Chi tiết một phiếu của sổ kho — lazy: chỉ gọi khi `enabled` (đang mở dòng). */
export function useStockLedgerDocumentDetail(key: BeLedgerDocumentKey, enabled: boolean) {
  return useQuery({
    queryKey: ['stock', 'be', 'movement-document-detail', key],
    enabled,
    queryFn: () => beLedgerDocumentDetail(key),
  })
}

/** Cảnh báo cận hạn dashboard (BE): `limit` dòng đầu + `total`. Mock dùng `useStock` nên không bật ở đây. */
export function useNearExpiryAlerts(
  branchId: string | null | undefined,
  days = 90,
  limit = 10,
  opts?: ListScopeOpts
) {
  return useQuery({
    queryKey: ['stock', 'be', 'near-expiry', branchId ?? null, days, limit],
    // branchId null + `enabled` = toàn chuỗi (ADMIN không gửi branchId).
    enabled: isRealDomain('stock') && (opts?.enabled ?? Boolean(branchId)),
    queryFn: () => beNearExpiry({ branchId: branchId ?? null, days, limit }),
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
