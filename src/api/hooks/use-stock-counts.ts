import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  countCompletionWarningSchema,
  stockCountDetailSchema,
  stockCountPageSchema,
  type CountCompletionWarning,
  type CreateStockCountInput,
  type StockCountDetail,
  type StockCountPage,
  type StockCountStatus,
  type StockCountSummary,
  type UpdateStockCountInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import type { ListScopeOpts } from './list-scope'
import { beAdjustmentCtx, DEFAULT_ADJUSTMENT_REASON, toBeDocStatus, type BeAdjustmentDetail } from '@/api/adapters/be-adjustment-adapter'
import { toFeStockCountDetail } from '@/api/adapters/be-adjustment-to-fe'
import { toBeStockTakeCreate } from '@/api/adapters/be-adjustment-payload'
import { useAuthStore } from '@/stores/auth-store'
import { mapConcurrent } from './be-map-concurrent'
import {
  beAdjustmentDetail, beAdjustmentStaff, beCancelAdjustment, beConfirmAdjustment, beCreateAdjustment,
  beFetchAllAdjustmentRows, beListAdjustmentRows, beToggleAdjustmentFavourite, beUpdateAdjustment,
  listRowAsDetail, NO_LINES_CTX, type BeAdjustmentListRow,
} from './adjustments-be-api'

const KEY = ['stock-counts']
const detailKey = (id: string | undefined) => [...KEY, 'detail', id]
const isBe = () => isRealDomain('stock-count')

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

/** Tham số lọc BE: chỉ trạng thái/ngày/mã; người tạo, hàng, lô, sort BE chưa có (UI đã khoá). */
const toBeFilter = (p: StockCountsParams) => ({
  branchId: p.branchId, statuses: p.statuses?.map(toBeDocStatus), from: p.from, to: p.to, code: p.code,
  createdBy: p.createdBy, sort: p.sort,
})

/** Detail BE thô → view FE (cần ctx đơn vị/giá vốn từ store mock đã nạp). */
async function toFe(raw: BeAdjustmentDetail): Promise<StockCountDetail> {
  return toFeStockCountDetail(raw, await beAdjustmentCtx())
}

/**
 * Dòng danh sách kiểm kê BE → summary FE (không có dòng hàng). Số liệu giữ dấu do BE tính (6e091d0);
 * giá trị null (không có quyền xem giá vốn) → 0, cột tiền đã bị ẩn với người này.
 */
function toStockCountListItem(row: BeAdjustmentListRow): StockCountSummary {
  const { lines: _lines, ...head } = toFeStockCountDetail(listRowAsDetail(row), NO_LINES_CTX)
  const diffUp = row.diffUp ?? 0
  const diffDown = row.diffDown ?? 0
  const diffUpValue = row.diffUpValue ?? 0
  const diffDownValue = row.diffDownValue ?? 0
  return {
    ...head,
    lineCount: row.lineCount ?? row._count?.items ?? 0,
    totalCounted: row.totalActual ?? 0,
    totalDiff: diffUp - diffDown,
    diffUp, diffDown,
    totalDiffValue: diffUpValue - diffDownValue, diffUpValue, diffDownValue,
  }
}

export function useStockCounts(params: StockCountsParams, opts?: ListScopeOpts) {
  return useQuery<StockCountPage>({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: opts?.enabled ?? Boolean(params.branchId),
    // Giữ dữ liệu cũ khi chuyển trang/lọc; KHÔNG giữ khi đổi chi nhánh (tránh hiện phiếu chi nhánh cũ).
    placeholderData: (prev, prevQuery) =>
      (prevQuery?.queryKey[2] as { branchId?: string } | undefined)?.branchId === params.branchId ? prev : undefined,
    queryFn: async () => {
      if (isBe()) {
        // Chỉ danh sách — tổng lệch tăng/giảm lấy thẳng từ BE, không tải chi tiết từng phiếu.
        const res = await beListAdjustmentRows('STOCK_TAKE', {
          ...toBeFilter(params), page: params.page ?? 1, pageSize: params.pageSize ?? 20,
        })
        return { total: res.total, page: res.page, pageSize: res.pageSize, items: res.rows.map(toStockCountListItem) }
      }
      return stockCountPageSchema.parse((await api.get('/stock-counts', { params: toQuery(params) })).data)
    },
  })
}

/** Toàn bộ phiếu khớp bộ lọc — cho Xuất file. */
export async function fetchAllStockCounts(params: StockCountsParams): Promise<StockCountSummary[]> {
  if (isBe()) {
    return (await beFetchAllAdjustmentRows('STOCK_TAKE', toBeFilter(params))).map(toStockCountListItem)
  }
  const { data } = await api.get('/stock-counts', {
    params: { ...toQuery(params), page: 1, pageSize: 100_000 },
  })
  return stockCountPageSchema.parse(data).items
}

/** Chi tiết (kèm dòng) của nhiều phiếu — cho Xuất "File chi tiết". */
export async function fetchStockCountDetails(rows: { id: string }[]): Promise<StockCountDetail[]> {
  const ids = rows.map((r) => r.id)
  // BE: dòng đã là detail (có `lines`) thì dùng lại; còn lại tải ≤5 song song.
  if (isBe())
    return mapConcurrent(rows, 5, async (r) =>
      'lines' in r ? (r as StockCountDetail) : toFe(await beAdjustmentDetail(r.id))
    )
  return Promise.all(
    ids.map(async (id) => stockCountDetailSchema.parse((await api.get(`/stock-counts/${id}`)).data))
  )
}

export function useStockCount(id: string | undefined) {
  return useQuery<StockCountDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () =>
      isBe()
        ? toFe(await beAdjustmentDetail(id!))
        : stockCountDetailSchema.parse((await api.get(`/stock-counts/${id}`)).data),
  })
}

/** Người dùng cho bộ lọc "Người tạo" — không cần quyền user:read. */
export function useStockCountCreators() {
  return useQuery({
    queryKey: [...KEY, 'creators'],
    staleTime: 5 * 60_000,
    // BE: người tạo chọn trong nhân sự (`/stock-adjustment/staff`), lọc qua `createdBy`.
    queryFn: async () =>
      isBe()
        ? beAdjustmentStaff(undefined)
        : z.array(z.object({ id: z.string(), fullName: z.string() })).parse((await api.get('/stock-counts/creators')).data),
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
    // BE `/stock-adjustment/:id/warnings` trả đúng hình contract mock.
    queryFn: async () =>
      countCompletionWarningSchema.parse(
        (await api.get(isBe() ? `/stock-adjustment/${id}/warnings` : `/stock-counts/${id}/warnings`)).data
      ),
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
    mutationFn: async (input: CreateStockCountInput) => {
      if (!isBe()) return stockCountDetailSchema.parse((await api.post('/stock-counts', input)).data)
      // BE: chỉ gửi chi nhánh, lý do, ghi chú, lô + số đếm (mã/ngày/drugIds không có trong DTO).
      const body = toBeStockTakeCreate({
        branchId: input.branchId,
        reason: input.reason || DEFAULT_ADJUSTMENT_REASON.STOCK_TAKE,
        note: input.note,
        code: input.code,
        countDate: input.countDate,
        lines: input.lines,
      })
      return toFe(await beCreateAdjustment(body))
    },
    onSuccess: store,
    onError: handledByCaller,
  })
}

export function useUpdateStockCount() {
  const store = useStoreCount()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateStockCountInput & { reason?: string } }) => {
      if (!isBe()) return stockCountDetailSchema.parse((await api.put(`/stock-counts/${id}`, input)).data)
      // Mock nhận phần thay đổi; BE PUT thay toàn bộ → ghép: dòng hiện tại (bỏ thuốc bị gỡ) rồi đè/thêm dòng gửi lên.
      const current = await beAdjustmentDetail(id)
      const removed = new Set(input.removeDrugIds ?? [])
      // Số đếm có thể còn trống (null) — toBeStockTakeCreate tự báo lỗi nếu còn lô chưa đếm.
      const byLot = new Map<string, { lotId: string; countedQty: number | null; reason?: string }>(
        current.items
          .filter((it) => !removed.has(it.product.id))
          .map((it) => [it.batch.id, { lotId: it.batch.id, countedQty: it.actualQuantity ?? 0, reason: it.reason ?? undefined }]),
      )
      for (const l of input.lines ?? []) byLot.set(l.lotId, l)
      const lines = [...byLot.values()]
      const body = toBeStockTakeCreate({
        branchId: current.branchId,
        reason: input.reason || current.reason || DEFAULT_ADJUSTMENT_REASON.STOCK_TAKE,
        note: input.note ?? current.note ?? undefined,
        code: input.code,
        countDate: input.countDate,
        lines,
      })
      return toFe(await beUpdateAdjustment(id, body))
    },
    onSuccess: store,
    onError: handledByCaller,
  })
}

/** Chế độ BE: đưa chênh lệch vừa xác nhận vào store mock (POS thấy ngay). Lỗi replay chỉ cảnh báo. */
async function replayToMockStore(raw: BeAdjustmentDetail) {
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-adjustment-replay')
    mod.applyBeAdjustmentToStore(raw, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được phiếu kiểm kho BE vào store mock', error)
  }
}

/** Hoàn thành sinh điều chỉnh → làm mới cả phiếu VÀ tồn kho. BE: confirm phiếu DRAFT rồi replay. */
export function useCompleteStockCount() {
  const qc = useQueryClient()
  const store = useStoreCount()
  return useMutation({
    mutationFn: async (id: string) => {
      if (!isBe()) return stockCountDetailSchema.parse((await api.post(`/stock-counts/${id}/complete`)).data)
      const raw = await beConfirmAdjustment(id)
      await replayToMockStore(raw)
      return toFe(raw)
    },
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
    mutationFn: async (id: string) => {
      if (isBe()) return beToggleAdjustmentFavourite(id)
      return (await api.post(`/stock-counts/${id}/favourite`)).data as { isFavourite: boolean }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}

/** Mock huỷ nháp không lý do (truyền id). BE: `{id, reason}` bắt buộc lý do (chỉ huỷ được phiếu DRAFT). */
export function useCancelStockCount() {
  const store = useStoreCount()
  return useMutation({
    mutationFn: async (arg: string | { id: string; reason?: string }) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg
      if (!isBe()) return stockCountDetailSchema.parse((await api.post(`/stock-counts/${id}/cancel`)).data)
      if (!reason?.trim()) throw new Error('Cần nhập lý do huỷ phiếu')
      return toFe(await beCancelAdjustment(id, reason.trim()))
    },
    onSuccess: store,
    onError: handledByCaller,
  })
}
