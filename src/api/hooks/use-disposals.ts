import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  disposalDetailSchema,
  disposalPageSchema,
  type CreateDisposalInput,
  type DisposalDetail,
  type DisposalStatus,
  type DisposalSummary,
  type UpdateDisposalInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { beAdjustmentCtx, toBeDocStatus, type BeAdjustmentDetail } from '@/api/adapters/be-adjustment-adapter'
import { toBeDisposalCreate, type BeLotDrugResolver } from '@/api/adapters/be-adjustment-payload'
import { toFeDisposalDetail } from '@/api/adapters/be-adjustment-to-fe'
import { isRealDomain } from '@/api/real-domains'
import type { ListScopeOpts } from './list-scope'
import { useAuthStore } from '@/stores/auth-store'
import {
  beAdjustmentDetail, beAdjustmentStaff, beCancelAdjustment, beConfirmAdjustment, beCreateAdjustment,
  beFetchAllAdjustmentRows, beListAdjustmentRows, beToggleAdjustmentFavourite, beUpdateAdjustment,
  listRowAsDetail, listRowTotals, NO_LINES_CTX, type BeAdjustmentListRow,
} from './adjustments-be-api'
import { mapConcurrent } from './be-map-concurrent'
import { KEY_STATUS, KEY_TRANSACTIONS } from './use-dqg'

const KEY = ['disposals']
const detailKey = (id: string | undefined) => [...KEY, 'detail', id]

export interface DisposalsParams {
  branchId?: string | null
  code?: string
  /** YYYY-MM-DD, theo ngày local của thời gian xuất huỷ. */
  from?: string
  to?: string
  statuses?: DisposalStatus[]
  createdBy?: string[]
  issuerIds?: string[]
  /** Tìm nâng cao: mã/tên hàng; số lô hoặc HSD. */
  productQ?: string
  lotQ?: string
  /** Cột sắp xếp, tiền tố '-' = giảm dần. Mặc định '-disposedAt'. */
  sort?: string
  page?: number
  pageSize?: number
}

const csv = (v?: string[]) => (v?.length ? v.join(',') : undefined)
/** Mảng → chuỗi phân tách dấu phẩy; axios bỏ qua undefined. */
const toQuery = ({ statuses, createdBy, issuerIds, branchId, ...rest }: DisposalsParams) => ({
  ...rest,
  branchId: branchId ?? undefined,
  statuses: csv(statuses),
  createdBy: csv(createdBy),
  issuerIds: csv(issuerIds),
})

/** Chế độ BE (đợt 6): `/stock-adjustment?type=DISPOSE`. BE lọc: 1 trạng thái, ngày lập phiếu, mã; còn lại khoá (R16). */
const real = () => isRealDomain('disposal')
const toBeParams = (p: DisposalsParams) => ({
  branchId: p.branchId, from: p.from, to: p.to, code: p.code, statuses: p.statuses?.map(toBeDocStatus),
  createdBy: p.createdBy, handlerIds: p.issuerIds, product: p.productQ, lot: p.lotQ, sort: p.sort,
})

/** Dòng danh sách BE → dòng bảng (không có `lines`: xuất file chi tiết / mở phiếu sẽ tải chi tiết). */
function toDisposalListItem(row: BeAdjustmentListRow): DisposalSummary {
  const { lines: _lines, itemNotes: _notes, ...head } = toFeDisposalDetail(listRowAsDetail(row), NO_LINES_CTX)
  return { ...head, ...listRowTotals(row) }
}

export function useDisposals(params: DisposalsParams, opts?: ListScopeOpts) {
  return useQuery({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: opts?.enabled ?? Boolean(params.branchId),
    // Giữ dữ liệu cũ khi chuyển trang/lọc; KHÔNG giữ khi đổi chi nhánh (tránh hiện phiếu chi nhánh cũ).
    placeholderData: (prev, prevQuery) =>
      (prevQuery?.queryKey[2] as { branchId?: string } | undefined)?.branchId === params.branchId ? prev : undefined,
    queryFn: async () => {
      if (!real()) return disposalPageSchema.parse((await api.get('/disposals', { params: toQuery(params) })).data)
      const { page = 1, pageSize = 15 } = params
      // F11: chỉ danh sách (tổng SL / giá trị từ BE) — không tải chi tiết từng phiếu.
      const res = await beListAdjustmentRows('DISPOSE', { ...toBeParams(params), page, pageSize })
      return { total: res.total, page: res.page, pageSize: res.pageSize, items: res.rows.map(toDisposalListItem) }
    },
  })
}

/** Toàn bộ phiếu khớp bộ lọc — cho Xuất file. */
export async function fetchAllDisposals(params: DisposalsParams): Promise<DisposalSummary[]> {
  if (real()) {
    return (await beFetchAllAdjustmentRows('DISPOSE', toBeParams(params))).map(toDisposalListItem)
  }
  const { data } = await api.get('/disposals', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return disposalPageSchema.parse(data).items
}

/** Chi tiết (kèm dòng) của nhiều phiếu — cho "File chi tiết". */
export async function fetchDisposalDetails(rows: { id: string }[]): Promise<DisposalDetail[]> {
  const ids = rows.map((r) => r.id)
  if (real()) {
    // Dòng đã là detail (có `lines`) thì dùng lại; còn lại tải ≤5 song song.
    const ctx = await beAdjustmentCtx()
    return mapConcurrent(rows, 5, async (r) =>
      'lines' in r ? (r as DisposalDetail) : toFeDisposalDetail(await beAdjustmentDetail(r.id), ctx)
    )
  }
  return Promise.all(ids.map(async (id) => disposalDetailSchema.parse((await api.get(`/disposals/${id}`)).data)))
}

export function useDisposal(id: string | undefined) {
  return useQuery<DisposalDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () =>
      real()
        ? toFeDisposalDetail(await beAdjustmentDetail(id!), await beAdjustmentCtx())
        : disposalDetailSchema.parse((await api.get(`/disposals/${id}`)).data),
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên của chi nhánh cho ô Người xuất huỷ / Người tạo (không cần user:read). */
export function useDisposalStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId ?? 'all'],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      real()
        ? beAdjustmentStaff(branchId)
        : staffSchema.parse((await api.get('/disposals/staff', { params: { branchId: branchId ?? undefined } })).data),
  })
}

/** Giá vốn bình quân / đơn vị gốc theo thuốc của chi nhánh. Xuất huỷ không đổi giá vốn nên cache được. */
export function useDisposalCosts(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'costs', branchId],
    // BE: đơn giá tạm tính lấy từ `useDocStockRows().costs` (importPrice lô), không có `/disposals/costs`.
    enabled: Boolean(branchId) && !real(),
    staleTime: 60_000,
    queryFn: async () =>
      z.record(z.string(), z.number()).parse((await api.get('/disposals/costs', { params: { branchId } })).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Ghi phiếu vào cache chi tiết rồi làm mới danh sách. */
function useStoreDoc() {
  const qc = useQueryClient()
  return (saved: DisposalDetail) => {
    qc.setQueryData(detailKey(saved.id), saved)
    return qc.invalidateQueries({ queryKey: [...KEY, 'list'] })
  }
}

/** Hoàn thành / huỷ đổi tồn và hàng đợi DQG → làm mới cả các nơi đó. */
function useStoreDocAndStock() {
  const qc = useQueryClient()
  const storeDoc = useStoreDoc()
  return (saved: DisposalDetail) =>
    Promise.all([
      storeDoc(saved),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: KEY_TRANSACTIONS }),
      qc.invalidateQueries({ queryKey: KEY_STATUS }),
    ])
}

/** Đầu vào tạo phiếu; BE cần thêm `drugOf` (lô → thuốc) để `itemNotes` thành `reason` dòng (R8). */
export type CreateDisposalArg = CreateDisposalInput & { drugOf?: BeLotDrugResolver }

/** BE: đưa phiếu vừa xác nhận vào store mock (POS thấy ngay) trước khi invalidate; lỗi replay chỉ cảnh báo. */
async function replayToMockStore(raw: BeAdjustmentDetail) {
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-adjustment-replay')
    mod.applyBeAdjustmentToStore(raw, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được tồn kho BE vào store mock', error)
  }
}

async function replayCancelToMockStore(raw: BeAdjustmentDetail) {
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-adjustment-replay')
    mod.applyBeAdjustmentCancelToStore(raw, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đảo được tồn mock sau khi huỷ phiếu', error)
  }
}

export function useCreateDisposal() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ drugOf, ...input }: CreateDisposalArg) => {
      if (!real()) return disposalDetailSchema.parse((await api.post('/disposals', input)).data)
      const raw = await beCreateAdjustment(toBeDisposalCreate(input, drugOf))
      return toFeDisposalDetail(raw, await beAdjustmentCtx())
    },
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdateDisposal() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input, drugOf }: { id: string; input: UpdateDisposalInput; drugOf?: BeLotDrugResolver }) => {
      if (!real()) return disposalDetailSchema.parse((await api.put(`/disposals/${id}`, input)).data)
      // Payload tạo cần branchId để kiểm dữ liệu; BE bỏ qua (PUT không nhận branchId/type).
      const raw = await beUpdateAdjustment(id, toBeDisposalCreate({ ...input, branchId: '' }, drugOf))
      return toFeDisposalDetail(raw, await beAdjustmentCtx())
    },
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useCompleteDisposal() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (id: string) => {
      if (!real()) return disposalDetailSchema.parse((await api.post(`/disposals/${id}/complete`)).data)
      const raw = await beConfirmAdjustment(id)
      await replayToMockStore(raw)
      return toFeDisposalDetail(raw, await beAdjustmentCtx())
    },
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Mock: truyền id. BE: `{id, reason}` (lý do bắt buộc ≤500), chỉ huỷ được phiếu nháp nên không cần replay kho. */
export function useCancelDisposal() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (arg: string | { id: string; reason?: string }) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg
      if (!real()) return disposalDetailSchema.parse((await api.post(`/disposals/${id}/cancel`)).data)
      if (!reason?.trim()) throw new Error('Cần nhập lý do huỷ phiếu')
      const before = await beAdjustmentDetail(id)
      const raw = await beCancelAdjustment(id, reason.trim())
      // Huỷ phiếu đã xác nhận: BE đã hoàn tồn → đảo trong store mock (POS thấy ngay).
      if (before.status === 'CONFIRMED') await replayCancelToMockStore(raw)
      return toFeDisposalDetail(raw, await beAdjustmentCtx())
    },
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Ngôi sao ở danh sách. Chỉ làm mới danh sách. */
export function useToggleDisposalFavourite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      if (real()) return beToggleAdjustmentFavourite(id)
      return (await api.post(`/disposals/${id}/favourite`)).data as { isFavourite: boolean }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}
