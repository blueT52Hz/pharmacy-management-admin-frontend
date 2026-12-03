import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  allocationPreviewSchema,
  salesOrderDetailSchema,
  type AllocationPreview,
  type CreateSalesOrderInput,
  type PaymentMethod,
  type PreviewAllocationRequest,
  type SalesOrderDetail,
  type SalesOrderStatus, isBePaymentMethod } from '@/api/contract'
import type { BeOrderDetail } from '@/api/adapters/be-order-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import type { ListScopeOpts } from './list-scope'
import { getApiError } from '@/lib/get-api-error'
import { useAuthStore } from '@/stores/auth-store'
import {
  beCancelOrder, beCreatePosOrder, beListOrders, beOrderDetail, beOrderDetailRaw, bePayOrder, bePreviewAllocation,
  beReplaceOrderItems, beVoidOrder, toFeOrder, type BeVoidInput,
} from './orders-be-api'
import type { BeOrderLinesInput } from '@/api/adapters/be-order-payload'
import { toFeSalesOrderDetail } from '@/api/adapters/be-order-adapter'

const KEY = ['sales-orders']
const listSchema = z.array(salesOrderDetailSchema)
const previewListSchema = z.array(allocationPreviewSchema)

/** Hoá đơn bán đi qua BE `/order` khi domain `sales-order` thật (đợt 7). */
const isBe = () => isRealDomain('sales-order')

export interface UseSalesOrdersParams {
  branchId: string | null | undefined
  status?: SalesOrderStatus
  q?: string
}

export function useSalesOrders(params: UseSalesOrdersParams) {
  return useQuery<SalesOrderDetail[]>({
    // branchId nằm trong key: đổi chi nhánh không được thấy hoá đơn của chi nhánh cũ.
    queryKey: [...KEY, params.branchId, params],
    // Chế độ BE dùng `useBeSalesOrdersPage` (phân trang server) — hook mock này tắt.
    enabled: Boolean(params.branchId) && !isBe(),
    queryFn: async () =>
      listSchema.parse((await api.get('/sales-orders', { params })).data),
  })
}

export interface UseBeSalesOrdersPageParams {
  branchId: string | null | undefined
  /** BE chỉ lọc 1 trạng thái; caller đã chọn nhiều thì truyền undefined (R10). */
  status?: SalesOrderStatus
  /** Mã đơn hoặc SĐT khách. */
  search?: string
  /** Trang từ 1. */
  page: number
  pageSize: number
}

/** Chỉ chế độ BE: một trang hoá đơn (phân trang server) + chi tiết từng đơn (1+N, R9). */
export function useBeSalesOrdersPage(params: UseBeSalesOrdersPageParams, opts?: ListScopeOpts) {
  return useQuery({
    // branchId (null = Toàn chuỗi) nằm trong params → trong key.
    queryKey: [...KEY, 'be', params],
    enabled: (opts?.enabled ?? Boolean(params.branchId)) && isBe(),
    placeholderData: (prev) => prev,
    queryFn: () => beListOrders({ ...params, branchId: params.branchId ?? null }),
  })
}

export function useSalesOrder(id: string | undefined) {
  return useQuery<SalesOrderDetail>({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      isBe()
        ? beOrderDetail(id!)
        : salesOrderDetailSchema.parse((await api.get(`/sales-orders/${id}`)).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Bán/huỷ làm tồn kho đổi → làm mới cả hoá đơn lẫn tồn kho; Tổng bán / lịch sử của KH cũng đổi. */
function useInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['sales-orders'] }),
      qc.invalidateQueries({ queryKey: ['customers'] }),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: ['pos-products'] }),
    ])
}

/**
 * Chế độ BE: đưa biến động tồn (tạo = giữ hàng, huỷ = hoàn) + bản sao hoá đơn (thu) vào store mock TRƯỚC khi
 * invalidate (R5/R6). Cầu nối import lười để mock không vào bundle đường BE chính. Lỗi chỉ cảnh báo: BE đã ghi
 * xong, không được làm mutation reject.
 */
async function replayToMockStore(
  raw: BeOrderDetail,
  step: 'create' | 'replace' | 'pay' | 'cancel' | 'void',
  opts?: { customerId?: string }
) {
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-order-replay')
    mod.applyBeOrderToStore(raw, step, useAuthStore.getState().auth.user?.id ?? 'be-unknown', opts)
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được đơn bán BE vào store mock', error)
  }
}

/** toFeOrder có thể GET /product; BE đã ghi xong thì lỗi map không được làm mutation reject → fallback adapter. */
const mapAfterWrite = (raw: BeOrderDetail) => toFeOrder(raw).catch(() => toFeSalesOrderDetail(raw))

/** Đơn thu xong nhờ đọc lại sau 1701 (phản hồi pay trước đó bị mất) — caller dùng để báo "đã được thu". */
const alreadyPaidOrders = new WeakSet<object>()
export const wasAlreadyPaid = (order: SalesOrderDetail) => alreadyPaidOrders.has(order)

/**
 * Sau 1701 (đơn không còn PENDING): đọc lại đơn. CANCELLED → hoàn tồn mock (replay cancel, idempotent);
 * COMPLETED → ghi bản sao hoá đơn (replay pay) và trả detail thô. Lỗi đọc chỉ cảnh báo.
 */
async function recoverAfterInvalidState(id: string, customerId?: string): Promise<BeOrderDetail | null> {
  try {
    const cur = await beOrderDetailRaw(id)
    if (cur.status === 'CANCELLED') await replayToMockStore(cur, 'cancel')
    else if (cur.status === 'COMPLETED') {
      await replayToMockStore(cur, 'pay', { customerId })
      return cur
    }
  } catch (e) {
    console.warn('[order] không đọc lại được đơn sau lỗi 1701', e)
  }
  return null
}

/**
 * Chỉ BE (PHA-51): trạng thái đơn đang chờ khách chuyển khoản. `PENDING` kèm tổng tiền BE; `COMPLETED` kèm chi tiết
 * (đã ghi bản sao mock); `CLOSED` = đơn đã bị huỷ / hết hạn.
 */
export async function checkTransferOrder(id: string, customerId?: string) {
  const raw = await beOrderDetailRaw(id)
  if (raw.status === 'PENDING') return { status: 'PENDING' as const, total: toFeSalesOrderDetail(raw).total }
  if (raw.status === 'COMPLETED') {
    await replayToMockStore(raw, 'pay', { customerId })
    return { status: 'COMPLETED' as const, order: await mapAfterWrite(raw) }
  }
  if (raw.status === 'CANCELLED') await replayToMockStore(raw, 'cancel')
  return { status: 'CLOSED' as const }
}

export type TransferOrderState = Awaited<ReturnType<typeof checkTransferOrder>>

/** Làm mới hoá đơn / tồn / khách sau khi đơn hoàn tất ngoài mutation (webhook thu tiền). */
export const useRefreshAfterSale = () => useInvalidate()

export function useCreateSalesOrder() {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSalesOrderInput) => {
      if (!isBe()) return salesOrderDetailSchema.parse((await api.post('/sales-orders', input)).data)
      // BE giữ hàng ngay khi tạo → replay trừ tồn mock (R5).
      const raw = await beCreatePosOrder(input)
      await replayToMockStore(raw, 'create')
      return mapAfterWrite(raw)
    },
    // Mock: nháp chưa đụng tồn, chỉ cần làm mới danh sách. BE: tồn mock đã đổi → làm mới đủ.
    onSuccess: () => (isBe() ? invalidate() : qc.invalidateQueries({ queryKey: ['sales-orders'] })),
    onError: handledByCaller,
  })
}

/**
 * Chỉ BE: thay dòng đơn PENDING (`PUT /order/:id/items`) — giữ mã đơn, BE chọn lô lại; replay giữ hàng mới vào
 * store mock. 1701 (đơn đã bị huỷ/thu) → đọc lại để hoàn tồn mock rồi ném tiếp cho caller lập đơn mới.
 */
export function useReplaceSalesOrderItems() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: BeOrderLinesInput }) => {
      let raw: BeOrderDetail
      try {
        raw = await beReplaceOrderItems(id, input)
      } catch (error) {
        if (getApiError(error)?.code === 'INVALID_DOCUMENT_STATE') await recoverAfterInvalidState(id)
        throw error
      }
      await replayToMockStore(raw, 'replace')
      return mapAfterWrite(raw)
    },
    onSettled: invalidate,
    onError: handledByCaller,
  })
}

/** Mock: truyền id. BE: thu tiền `{id, paymentMethod, transactionCode?, customerId?}` (`customerId` = khách mock cho bản sao). */
export type CompleteSalesOrderArg =
  | string
  | { id: string; paymentMethod?: PaymentMethod; transactionCode?: string; note?: string; customerId?: string }

export function useCompleteSalesOrder() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (arg: CompleteSalesOrderArg) => {
      const { id, paymentMethod = 'cash', transactionCode, note, customerId } =
        typeof arg === 'string' ? { id: arg } : arg
      if (!isBe()) return salesOrderDetailSchema.parse((await api.post(`/sales-orders/${id}/complete`)).data)
      // UI ẩn "Ví" khi chạy BE thật; chặn thêm ở đây cho chắc (BE chỉ nhận tiền mặt / chuyển khoản / thẻ).
      if (!isBePaymentMethod(paymentMethod)) throw new Error('BE chưa hỗ trợ thanh toán bằng Ví')
      let raw: BeOrderDetail
      try {
        raw = await bePayOrder(id, { paymentMethod, transactionCode, note })
      } catch (error) {
        // 1701: COMPLETED → đơn đã thu (phản hồi trước mất) = thành công; CANCELLED (job 30') → hoàn tồn mock, ném tiếp.
        if (getApiError(error)?.code !== 'INVALID_DOCUMENT_STATE') throw error
        const paid = await recoverAfterInvalidState(id, customerId)
        if (!paid) throw error
        const order = await mapAfterWrite(paid)
        alreadyPaidOrders.add(order)
        return order
      }
      // Thu không đổi tồn (BE trừ onHand + nhả giữ cùng lúc); ghi bản sao hoá đơn cho thống kê mock (R6).
      await replayToMockStore(raw, 'pay', { customerId })
      return mapAfterWrite(raw)
    },
    // Cả khi lỗi 1701: làm mới để thấy trạng thái thật của đơn.
    onSettled: invalidate,
    onError: handledByCaller,
  })
}

/** Mock: huỷ nháp (truyền id). BE: `{id, reason}` bắt buộc lý do ≤500, hoàn tồn mock. */
export function useCancelDraftSalesOrder() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (arg: string | { id: string; reason?: string }) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg
      if (!isBe()) return salesOrderDetailSchema.parse((await api.post(`/sales-orders/${id}/cancel-draft`)).data)
      if (!reason?.trim()) throw new Error('Cần nhập lý do huỷ đơn')
      let raw: BeOrderDetail
      try {
        raw = await beCancelOrder(id, reason)
      } catch (error) {
        // 1701: job 30' đã huỷ trước → hoàn tồn mock (idempotent) rồi ném tiếp (caller coi như xong).
        if (getApiError(error)?.code === 'INVALID_DOCUMENT_STATE') await recoverAfterInvalidState(id)
        throw error
      }
      await replayToMockStore(raw, 'cancel')
      return mapAfterWrite(raw)
    },
    onSettled: invalidate,
    onError: handledByCaller,
  })
}

/**
 * Mock: truyền id. BE: `{id, reason, refundAmount?, refundMethod?}` — lý do bắt buộc; đơn > 0đ phải khai số tiền
 * đã hoàn + hình thức hoàn. Hàng về đúng lô đã bán, replay hoàn tồn mock.
 */
export function useVoidSalesOrder() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (arg: string | ({ id: string } & Partial<BeVoidInput>)) => {
      const { id, ...input } = typeof arg === 'string' ? { id: arg } : arg
      if (!isBe()) return salesOrderDetailSchema.parse((await api.post(`/sales-orders/${id}/void`)).data)
      if (!input.reason?.trim()) throw new Error('Cần nhập lý do huỷ hoá đơn')
      const raw = await beVoidOrder(id, { ...input, reason: input.reason })
      await replayToMockStore(raw, 'void')
      return mapAfterWrite(raw)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/**
 * Xem trước FEFO. Dùng useMutation (không useQuery) để màn hình tự quyết thời
 * điểm gọi (debounce) — useQuery sẽ gọi lại mỗi lần giỏ đổi một ký tự.
 * Chỉ đọc, không đổi dữ liệu nên không invalidate gì. BE: `POST /order/preview-allocation` (không giữ hàng).
 */
export function usePreviewAllocation() {
  return useMutation<AllocationPreview[], Error, PreviewAllocationRequest>({
    mutationFn: async (input) => {
      if (isBe()) return bePreviewAllocation(input)
      return previewListSchema.parse((await api.post('/sales-orders/preview-allocation', input)).data)
    },
    onError: handledByCaller,
  })
}
