import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  countCompletionWarningSchema,
  stockCountDetailSchema,
  stockCountPageSchema,
  type CountCompletionWarning,
  type CreateStockCountInput,
  type StockCountDetail,
  type StockCountStatus,
  type StockCountSummary,
  type UpdateStockCountInput,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['stock-counts']
const detailKey = (id: string | undefined) => [...KEY, 'detail', id]

export interface StockCountsParams {
  branchId?: string | null
  code?: string
  /** YYYY-MM-DD, theo ngày local của thời gian kiểm. */
  from?: string
  to?: string
  statuses?: StockCountStatus[]
  createdBy?: string[]
  /** Mã / tên hàng có trong phiếu. */
  product?: string
  /** Số lô / HSD có trong phiếu. */
  lot?: string
  /** Cột sắp xếp, tiền tố '-' = giảm dần. Mặc định '-countDate'. */
  sort?: string
  page?: number
  pageSize?: number
}

/** Mảng → chuỗi phân tách dấu phẩy; axios bỏ qua undefined. */
const toQuery = ({ statuses, createdBy, branchId, ...rest }: StockCountsParams) => ({
  ...rest,
  branchId: branchId ?? undefined,
  statuses: statuses?.length ? statuses.join(',') : undefined,
  createdBy: createdBy?.length ? createdBy.join(',') : undefined,
})

export function useStockCounts(params: StockCountsParams) {
  return useQuery({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: Boolean(params.branchId),
    placeholderData: (prev) => prev,
    queryFn: async () =>
      stockCountPageSchema.parse((await api.get('/stock-counts', { params: toQuery(params) })).data),
  })
}

/** Toàn bộ phiếu khớp bộ lọc — cho Xuất file. */
export async function fetchAllStockCounts(params: StockCountsParams): Promise<StockCountSummary[]> {
  const { data } = await api.get('/stock-counts', {
    params: { ...toQuery(params), page: 1, pageSize: 100_000 },
  })
  return stockCountPageSchema.parse(data).items
}

/** Chi tiết (kèm dòng) của nhiều phiếu — cho Xuất "File chi tiết". */
export async function fetchStockCountDetails(ids: string[]): Promise<StockCountDetail[]> {
  return Promise.all(
    ids.map(async (id) => stockCountDetailSchema.parse((await api.get(`/stock-counts/${id}`)).data))
  )
}

export function useStockCount(id: string | undefined) {
  return useQuery<StockCountDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () =>
      stockCountDetailSchema.parse((await api.get(`/stock-counts/${id}`)).data),
  })
}

/** Người dùng cho bộ lọc "Người tạo" — không cần quyền user:read. */
export function useStockCountCreators() {
  return useQuery({
    queryKey: [...KEY, 'creators'],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      z
        .array(z.object({ id: z.string(), fullName: z.string() }))
        .parse((await api.get('/stock-counts/creators')).data),
  })
}

/**
 * Cảnh báo lô mới / lô đã đổi tồn trước khi hoàn thành.
 * Luôn lấy lại khi mở: tồn đổi từ nơi khác (bán, nhập) mà không đi qua phiếu.
 */
export function useCountWarnings(id: string | undefined, enabled: boolean) {
  return useQuery<CountCompletionWarning>({
    queryKey: [...KEY, 'warnings', id],
    enabled: Boolean(id) && enabled,
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () =>
      countCompletionWarningSchema.parse((await api.get(`/stock-counts/${id}/warnings`)).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Ghi phiếu vào cache chi tiết (trang không nháy) rồi làm mới danh sách. */
function useStoreCount() {
  const qc = useQueryClient()
  return (saved: StockCountDetail) => {
    qc.setQueryData(detailKey(saved.id), saved)
    return qc.invalidateQueries({ queryKey: [...KEY, 'list'] })
  }
}

export function useCreateStockCount() {
  const store = useStoreCount()
  return useMutation({
    mutationFn: async (input: CreateStockCountInput) =>
      stockCountDetailSchema.parse((await api.post('/stock-counts', input)).data),
    onSuccess: store,
    onError: handledByCaller,
  })
}

export function useUpdateStockCount() {
  const store = useStoreCount()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateStockCountInput }) =>
      stockCountDetailSchema.parse((await api.put(`/stock-counts/${id}`, input)).data),
    onSuccess: store,
    onError: handledByCaller,
  })
}

/** Hoàn thành sinh điều chỉnh → làm mới cả phiếu VÀ tồn kho. */
export function useCompleteStockCount() {
  const qc = useQueryClient()
  const store = useStoreCount()
  return useMutation({
    mutationFn: async (id: string) =>
      stockCountDetailSchema.parse((await api.post(`/stock-counts/${id}/complete`)).data),
    onSuccess: (saved) =>
      Promise.all([
        store(saved),
        qc.invalidateQueries({ queryKey: ['stock'] }),
        qc.invalidateQueries({ queryKey: ['drugs'] }),
        qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      ]),
    onError: handledByCaller,
  })
}

/** Ngôi sao ở danh sách. Chỉ làm mới danh sách (chi tiết không hiện sao). */
export function useToggleStockCountFavourite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/stock-counts/${id}/favourite`)).data as { isFavourite: boolean },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}

export function useCancelStockCount() {
  const store = useStoreCount()
  return useMutation({
    mutationFn: async (id: string) =>
      stockCountDetailSchema.parse((await api.post(`/stock-counts/${id}/cancel`)).data),
    onSuccess: store,
    onError: handledByCaller,
  })
}
