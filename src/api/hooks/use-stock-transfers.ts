import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  stockTransferDetailSchema,
  type CreateStockTransferInput,
  type ReceiveTransferInput,
  type StockTransferDetail,
  type TransferStatus,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { beTransferDetailSchema, toFeTransferDetail, type BeTransferDetail } from '@/api/adapters/be-transfer-adapter'
import { getApiError } from '@/lib/get-api-error'
import { useAuthStore } from '@/stores/auth-store'
import {
  beCancelTransfer, beCreateTransfer, beListTransfers, beReceiveTransfer, beShipTransfer, beTransferDetail,
} from './transfers-be-api'

const KEY = ['stock-transfers']
const listSchema = z.array(stockTransferDetailSchema)

export interface UseStockTransfersParams {
  branchId: string | null | undefined
  status?: TransferStatus
  /** incoming: branchId là bên nhận; outgoing: bên gửi. Bỏ trống: cả hai. */
  direction?: 'incoming' | 'outgoing'
  q?: string
}

/** Nơi nhận khi lập phiếu (BE): mọi chi nhánh đang hoạt động — kể cả với PM bị ép phạm vi ở `/branch`. */
export function useTransferDestinations(enabled: boolean) {
  return useQuery({
    queryKey: ['transfer-destinations'],
    enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      z.array(z.object({ id: z.string(), code: z.string(), name: z.string() }))
        .parse((await api.get('/transfer/destinations')).data),
  })
}

export function useStockTransfers(params: UseStockTransfersParams) {
  return useQuery<StockTransferDetail[]>({
    // branchId nằm trong key: đổi chi nhánh không được thấy phiếu của chi nhánh cũ.
    queryKey: [...KEY, params.branchId, params],
    enabled: Boolean(params.branchId),
    queryFn: async () =>
      isRealDomain('stock-transfer')
        ? beListTransfers({ ...params, branchId: params.branchId! })
        : listSchema.parse((await api.get('/stock-transfers', { params })).data),
  })
}

export function useStockTransfer(id: string | undefined) {
  return useQuery<StockTransferDetail>({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      isRealDomain('stock-transfer')
        ? toFeTransferDetail(await beTransferDetail(id!))
        : stockTransferDetailSchema.parse((await api.get(`/stock-transfers/${id}`)).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Chế độ BE: 1701 (phiếu đã đổi trạng thái do người khác) → làm mới phiếu + tồn; caller vẫn tự toast. */
const refreshOnStaleState = (invalidate: () => unknown) => (error: unknown) => {
  if (getApiError(error)?.code === 'INVALID_DOCUMENT_STATE') void invalidate()
}

/** Chỉ đổi phiếu, không đụng tồn (create, update, submit, reject). */
function useInvalidateTransfers() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['stock-transfers'] })
}

/**
 * Đổi tồn (approve, receive, cancel) → làm mới cả phiếu, tồn kho VÀ hàng đi
 * đường. Thiếu 'stock-in-transit' thì khối "đang chuyển" trên /stock hiện số cũ.
 */
function useInvalidateWithStock() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['stock-transfers'] }),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: ['stock-in-transit'] }),
    ])
}

/** Chế độ BE: BE không có các bước này (sửa phiếu chờ, gửi duyệt, từ chối). */
const beUnsupported = (what: string) => new Error(`BE chưa hỗ trợ ${what}`)

/**
 * Chế độ BE: đưa bước gửi/nhận/huỷ vào store mock (POS, tồn kho mock thấy ngay) TRƯỚC khi invalidate. Cầu nối
 * import lười để mock không vào bundle đường BE chính. Lỗi replay chỉ cảnh báo: BE đã ghi xong, không được
 * làm mutation reject. Huỷ chỉ replay khi phiếu đã gửi hàng (đã trừ kho).
 */
async function replayToMockStore(raw: BeTransferDetail, step: 'ship' | 'receive' | 'cancel') {
  if (step === 'cancel' && !raw.shippedAt) return
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-transfer-replay')
    mod.applyBeTransferToStore(raw, step, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được điều chuyển BE vào store mock', error)
  }
}

export function useCreateStockTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async (input: CreateStockTransferInput) => {
      if (!isRealDomain('stock-transfer'))
        return stockTransferDetailSchema.parse((await api.post('/stock-transfers', input)).data)
      // Lô FE ở chế độ BE chính là id lô BE (useDocStockRows) → gửi thẳng làm batchId.
      const raw = await beCreateTransfer({
        fromBranchId: input.fromBranchId,
        toBranchId: input.toBranchId,
        note: input.note,
        items: input.lines.map((l) => ({ batchId: l.lotId, quantity: l.qtyInBase })),
      })
      return toFeTransferDetail(raw)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateStockTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateStockTransferInput }) => {
      if (!isRealDomain('stock-transfer'))
        return stockTransferDetailSchema.parse((await api.put(`/stock-transfers/${id}`, input)).data)
      // BE PUT /transfer/:id: chỉ phiếu PENDING, không đổi chi nhánh gửi.
      const raw = await api.put(`/transfer/${id}`, {
        toBranchId: input.toBranchId,
        note: input.note,
        items: input.lines.map((l) => ({ batchId: l.lotId, quantity: l.qtyInBase })),
      })
      return toFeTransferDetail(beTransferDetailSchema.parse(raw.data))
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useSubmitTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async (id: string) => {
      if (isRealDomain('stock-transfer')) throw beUnsupported('gửi duyệt phiếu điều chuyển')
      return stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/submit`)).data)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useRejectTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async (id: string) => {
      if (isRealDomain('stock-transfer')) throw beUnsupported('từ chối phiếu điều chuyển')
      return stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/reject`)).data)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useApproveTransfer() {
  const invalidate = useInvalidateWithStock()
  return useMutation({
    mutationFn: async (id: string) => {
      // Chế độ BE: "Duyệt" FE tương đương "Gửi hàng" (ship) — dùng useShipTransfer; giữ nhánh này cho caller cũ.
      if (isRealDomain('stock-transfer')) return shipTransfer(id)
      return stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/approve`)).data)
    },
    onSuccess: invalidate,
    onError: refreshOnStaleState(invalidate),
  })
}

async function shipTransfer(id: string) {
  const raw = await beShipTransfer(id)
  await replayToMockStore(raw, 'ship')
  return toFeTransferDetail(raw)
}

/** Gửi hàng: BE `POST /:id/ship` (PENDING → IN_TRANSIT, trừ kho gửi); mock = bước duyệt. */
export function useShipTransfer() {
  const invalidate = useInvalidateWithStock()
  return useMutation({
    mutationFn: async (id: string) => {
      if (isRealDomain('stock-transfer')) return shipTransfer(id)
      return stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/approve`)).data)
    },
    onSuccess: invalidate,
    onError: refreshOnStaleState(invalidate),
  })
}

/** Số thực nhận từng dòng (`input.lines`): BE `{itemId, receivedQuantity, varianceReason}`; bỏ trống = BE nhận đủ. */
export function useReceiveTransfer() {
  const invalidate = useInvalidateWithStock()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input?: ReceiveTransferInput }) => {
      if (isRealDomain('stock-transfer')) {
        const raw = await beReceiveTransfer(
          id,
          input?.lines.map((l) => ({
            itemId: l.lineId,
            receivedQuantity: l.qtyReceived,
            varianceReason: l.varianceReason?.trim() || undefined,
          })),
        )
        await replayToMockStore(raw, 'receive')
        return toFeTransferDetail(raw)
      }
      if (!input) throw new Error('Thiếu số lượng thực nhận')
      return stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/receive`, input)).data)
    },
    onSuccess: invalidate,
    onError: refreshOnStaleState(invalidate),
  })
}

/** Mock huỷ không lý do (truyền id). BE: `{id, reason}` bắt buộc lý do ≤500, huỷ được từ PENDING / IN_TRANSIT. */
export function useCancelTransfer() {
  const invalidate = useInvalidateWithStock()
  return useMutation({
    mutationFn: async (arg: string | { id: string; reason?: string }) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg
      if (!isRealDomain('stock-transfer'))
        return stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/cancel`)).data)
      if (!reason?.trim()) throw new Error('Cần nhập lý do huỷ phiếu')
      const raw = await beCancelTransfer(id, reason.trim())
      await replayToMockStore(raw, 'cancel')
      return toFeTransferDetail(raw)
    },
    onSuccess: invalidate,
    onError: refreshOnStaleState(invalidate),
  })
}
