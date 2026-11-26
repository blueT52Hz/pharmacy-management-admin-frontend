import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  internalUseDetailSchema,
  internalUsePageSchema,
  type CreateInternalUseInput,
  type InternalUseDetail,
  type InternalUseStatus,
  type InternalUseSummary,
  type UpdateInternalUseInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import type { ListScopeOpts } from './list-scope'
import { beAdjustmentCtx, toBeDocStatus, type BeAdjustmentDetail } from '@/api/adapters/be-adjustment-adapter'
import { toBeInternalUseCreate } from '@/api/adapters/be-adjustment-payload'
import { toFeInternalUseDetail } from '@/api/adapters/be-adjustment-to-fe'
import { useAuthStore } from '@/stores/auth-store'
import {
  beAdjustmentDetail, beAdjustmentStaff, beCancelAdjustment, beConfirmAdjustment, beCreateAdjustment,
  beFetchAllAdjustmentRows, beListAdjustmentRows, beToggleAdjustmentFavourite, beUpdateAdjustment,
  listRowAsDetail, listRowTotals, NO_LINES_CTX, type BeAdjustmentListRow,
} from './adjustments-be-api'
import { mapConcurrent } from './be-map-concurrent'
import { KEY_STATUS, KEY_TRANSACTIONS } from './use-dqg'

const KEY = ['internal-uses']
const detailKey = (id: string | undefined) => [...KEY, 'detail', id]

export interface InternalUsesParams {
  branchId?: string | null
  code?: string
  /** YYYY-MM-DD, theo ngày local của thời gian xuất. */
  from?: string
  to?: string
  statuses?: InternalUseStatus[]
  createdBy?: string[]
  issuerIds?: string[]
  typeIds?: string[]
  receiverIds?: string[]
  /** Cột sắp xếp, tiền tố '-' = giảm dần. Mặc định '-usedAt'. */
  sort?: string
  page?: number
  pageSize?: number
}

const csv = (v?: string[]) => (v?.length ? v.join(',') : undefined)
/** Mảng → chuỗi phân tách dấu phẩy; axios bỏ qua undefined. */
const toQuery = ({ statuses, createdBy, issuerIds, typeIds, receiverIds, branchId, ...rest }: InternalUsesParams) => ({
  ...rest,
  branchId: branchId ?? undefined,
  statuses: csv(statuses),
  createdBy: csv(createdBy),
  issuerIds: csv(issuerIds),
  typeIds: csv(typeIds),
  receiverIds: csv(receiverIds),
})

/** Chế độ BE (đợt 6): xuất nội bộ = `/stock-adjustment` type OTHER, quantity âm. BE không có PUT/sao/nhân viên/giá vốn riêng. */
const isBe = () => isRealDomain('internal-use')
/** Phiếu BE thô → view FE (danh sách dùng luôn bản chi tiết vì cũng là summary hợp lệ). */
async function toFeList(raws: BeAdjustmentDetail[]): Promise<InternalUseDetail[]> {
  const ctx = await beAdjustmentCtx()
  return raws.map((r) => toFeInternalUseDetail(r, ctx))
}
const toFeOne = async (raw: BeAdjustmentDetail): Promise<InternalUseDetail> => (await toFeList([raw]))[0]

/** Tham số lọc BE (R16): trạng thái chọn một, ngày lập phiếu, tìm theo mã; còn lại khoá. */
const toBeParams = (p: InternalUsesParams) => ({
  branchId: p.branchId,
  statuses: p.statuses?.map(toBeDocStatus),
  from: p.from,
  to: p.to,
  code: p.code,
  createdBy: p.createdBy,
  handlerIds: p.issuerIds,
  receiverIds: p.receiverIds,
  internalUseTypeIds: p.typeIds,
  sort: p.sort,
})

/** Dòng danh sách BE → dòng bảng (không có `lines`). */
function toInternalUseListItem(row: BeAdjustmentListRow): InternalUseSummary {
  const { lines: _lines, ...head } = toFeInternalUseDetail(listRowAsDetail(row), NO_LINES_CTX)
  return { ...head, ...listRowTotals(row) }
}

export function useInternalUses(params: InternalUsesParams, opts?: ListScopeOpts) {
  return useQuery({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: opts?.enabled ?? Boolean(params.branchId),
    // Giữ dữ liệu cũ khi chuyển trang/lọc; KHÔNG giữ khi đổi chi nhánh (tránh hiện phiếu chi nhánh cũ).
    placeholderData: (prev, prevQuery) =>
      (prevQuery?.queryKey[2] as { branchId?: string } | undefined)?.branchId === params.branchId ? prev : undefined,
    queryFn: async () => {
      if (!isBe()) return internalUsePageSchema.parse((await api.get('/internal-uses', { params: toQuery(params) })).data)
      // F11: chỉ danh sách (tổng SL / giá trị từ BE) — không tải chi tiết từng phiếu.
      const page = await beListAdjustmentRows('OTHER', { ...toBeParams(params), page: params.page ?? 1, pageSize: params.pageSize ?? 15 })
      return { items: page.rows.map(toInternalUseListItem), total: page.total, page: page.page, pageSize: page.pageSize }
    },
  })
}

/** Toàn bộ phiếu khớp bộ lọc — cho Xuất file. */
export async function fetchAllInternalUses(params: InternalUsesParams): Promise<InternalUseSummary[]> {
  if (isBe()) return (await beFetchAllAdjustmentRows('OTHER', toBeParams(params))).map(toInternalUseListItem)
  const { data } = await api.get('/internal-uses', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return internalUsePageSchema.parse(data).items
}

/** Chi tiết (kèm dòng) của nhiều phiếu — cho "File chi tiết". */
export async function fetchInternalUseDetails(rows: { id: string }[]): Promise<InternalUseDetail[]> {
  const ids = rows.map((r) => r.id)
  // BE: dòng đã là detail (có `lines`) thì dùng lại; còn lại tải ≤5 song song.
  if (isBe()) {
    const missing = rows.filter((r) => !('lines' in r)).map((r) => r.id)
    const fetched = await toFeList(await mapConcurrent(missing, 5, beAdjustmentDetail))
    const byId = new Map(fetched.map((d) => [d.id, d]))
    return rows.map((r) => ('lines' in r ? (r as InternalUseDetail) : byId.get(r.id)!))
  }
  return Promise.all(ids.map(async (id) => internalUseDetailSchema.parse((await api.get(`/internal-uses/${id}`)).data)))
}

export function useInternalUse(id: string | undefined) {
  return useQuery<InternalUseDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () =>
      isBe() ? toFeOne(await beAdjustmentDetail(id!)) : internalUseDetailSchema.parse((await api.get(`/internal-uses/${id}`)).data),
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên của chi nhánh cho ô Người xuất / Người nhận / Người tạo (không cần user:read). */
export function useInternalUseStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId ?? 'all'],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      isBe()
        ? beAdjustmentStaff(branchId)
        : staffSchema.parse((await api.get('/internal-uses/staff', { params: { branchId: branchId ?? undefined } })).data),
  })
}

/** Giá vốn bình quân / đơn vị gốc theo thuốc của chi nhánh. Xuất dùng không đổi giá vốn nên cache được. */
export function useInternalUseCosts(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'costs', branchId],
    // BE: giá vốn lấy từ lô qua `useDocStockRows().costs`.
    enabled: Boolean(branchId) && !isBe(),
    staleTime: 60_000,
    queryFn: async () =>
      z.record(z.string(), z.number()).parse((await api.get('/internal-uses/costs', { params: { branchId } })).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Ghi phiếu vào cache chi tiết rồi làm mới danh sách. */
function useStoreDoc() {
  const qc = useQueryClient()
  return (saved: InternalUseDetail) => {
    qc.setQueryData(detailKey(saved.id), saved)
    return qc.invalidateQueries({ queryKey: [...KEY, 'list'] })
  }
}

/**
 * Chế độ BE: đưa phiếu vừa xác nhận vào store mock (POS thấy tồn đổi ngay) TRƯỚC khi invalidate. Lỗi replay chỉ
 * cảnh báo — BE đã ghi xong, không được làm mutation reject.
 */
async function replayToMockStore(raw: BeAdjustmentDetail) {
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-adjustment-replay')
    mod.applyBeAdjustmentToStore(raw, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được phiếu điều chỉnh BE vào store mock', error)
  }
}

/** Hoàn thành / huỷ đổi tồn và hàng đợi DQG → làm mới cả các nơi đó. */
function useStoreDocAndStock() {
  const qc = useQueryClient()
  const storeDoc = useStoreDoc()
  return (saved: InternalUseDetail) =>
    Promise.all([
      storeDoc(saved),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: KEY_TRANSACTIONS }),
      qc.invalidateQueries({ queryKey: KEY_STATUS }),
    ])
}

export function useCreateInternalUse() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async (input: CreateInternalUseInput) =>
      isBe()
        ? toFeOne(await beCreateAdjustment(toBeInternalUseCreate(input)))
        : internalUseDetailSchema.parse((await api.post('/internal-uses', input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdateInternalUse() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateInternalUseInput }) => {
      if (!isBe()) return internalUseDetailSchema.parse((await api.put(`/internal-uses/${id}`, input)).data)
      // Payload tạo cần branchId để kiểm; BE PUT không nhận branchId/type nên bỏ đi trong beUpdateAdjustment.
      const raw = await beUpdateAdjustment(id, toBeInternalUseCreate({ ...input, branchId: '' }))
      return toFeOne(raw)
    },
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useCompleteInternalUse() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (id: string) => {
      if (!isBe()) return internalUseDetailSchema.parse((await api.post(`/internal-uses/${id}/complete`)).data)
      const raw = await beConfirmAdjustment(id)
      await replayToMockStore(raw)
      return toFeOne(raw)
    },
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Mock: `id`. BE: `{id, reason}` bắt buộc lý do (≤500); huỷ phiếu đã xác nhận → BE hoàn tồn, đảo store mock. */
export function useCancelInternalUse() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (arg: string | { id: string; reason?: string }) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg
      if (!isBe()) return internalUseDetailSchema.parse((await api.post(`/internal-uses/${id}/cancel`)).data)
      if (!reason?.trim()) throw new Error('Cần nhập lý do huỷ phiếu')
      const before = await beAdjustmentDetail(id)
      const raw = await beCancelAdjustment(id, reason.trim())
      if (before.status === 'CONFIRMED') {
        try {
          const mod = await import('@/mocks/bridge/stock-bridge-adjustment-replay')
          mod.applyBeAdjustmentCancelToStore(raw, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
        } catch (error) {
          console.warn('[stock-bridge] không đảo được tồn mock sau khi huỷ phiếu', error)
        }
      }
      return toFeOne(raw)
    },
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Ngôi sao ở danh sách. Chỉ làm mới danh sách. */
export function useToggleInternalUseFavourite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      if (isBe()) return beToggleAdjustmentFavourite(id)
      return (await api.post(`/internal-uses/${id}/favourite`)).data as { isFavourite: boolean }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}
