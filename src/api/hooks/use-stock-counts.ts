import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  countCompletionWarningSchema,
  stockCountDetailSchema,
  type CountCompletionWarning,
  type CreateStockCountInput,
  type StockCountDetail,
  type StockCountStatus,
  type UpdateCountLinesInput,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['stock-counts']
const listSchema = z.array(stockCountDetailSchema)

export interface UseStockCountsParams {
  branchId: string | null | undefined
  status?: StockCountStatus
}

export function useStockCounts(params: UseStockCountsParams) {
  return useQuery<StockCountDetail[]>({
    // branchId nằm trong key: đổi chi nhánh không được thấy phiếu của chi nhánh cũ.
    queryKey: [...KEY, params.branchId, params],
    enabled: Boolean(params.branchId),
    queryFn: async () =>
      listSchema.parse((await api.get('/stock-counts', { params })).data),
  })
}

export function useStockCount(id: string | undefined) {
  return useQuery<StockCountDetail>({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      stockCountDetailSchema.parse((await api.get(`/stock-counts/${id}`)).data),
  })
}

/**
 * Cảnh báo lô mới / lô đã đổi tồn — chỉ có nghĩa khi phiếu đang kiểm.
 * Luôn lấy lại khi mở: tồn đổi từ nơi khác (bán, nhập) mà không đi qua phiếu.
 */
export function useCountWarnings(
  id: string | undefined,
  status: StockCountStatus | undefined
) {
  return useQuery<CountCompletionWarning>({
    queryKey: [...KEY, 'warnings', id],
    enabled: Boolean(id) && status === 'counting',
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () =>
      countCompletionWarningSchema.parse(
        (await api.get(`/stock-counts/${id}/warnings`)).data
      ),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Chỉ đổi phiếu, không đụng tồn (tạo, bắt đầu, nhập số đếm, huỷ). */
function useInvalidateCounts() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

export function useCreateStockCount() {
  const invalidate = useInvalidateCounts()
  return useMutation({
    mutationFn: async (input: CreateStockCountInput) =>
      stockCountDetailSchema.parse((await api.post('/stock-counts', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useStartStockCount() {
  const invalidate = useInvalidateCounts()
  return useMutation({
    mutationFn: async (id: string) =>
      stockCountDetailSchema.parse((await api.post(`/stock-counts/${id}/start`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Nhập số đếm chưa đụng tồn → chỉ làm mới phiếu. */
export function useUpdateCountLines() {
  const invalidate = useInvalidateCounts()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateCountLinesInput }) =>
      stockCountDetailSchema.parse((await api.put(`/stock-counts/${id}/lines`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Hoàn tất sinh điều chỉnh → làm mới cả phiếu VÀ tồn kho. */
export function useCompleteStockCount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      stockCountDetailSchema.parse((await api.post(`/stock-counts/${id}/complete`)).data),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['stock-counts'] }),
        qc.invalidateQueries({ queryKey: ['stock'] }),
        qc.invalidateQueries({ queryKey: ['drugs'] }),
        qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      ]),
    onError: handledByCaller,
  })
}

export function useCancelStockCount() {
  const invalidate = useInvalidateCounts()
  return useMutation({
    mutationFn: async (id: string) =>
      stockCountDetailSchema.parse((await api.post(`/stock-counts/${id}/cancel`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
