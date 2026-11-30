import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  dqgMappingRowSchema,
  dqgMappingSuggestionSchema,
  dqgNationalDrugSchema,
  dqgNationalUnitSchema,
  dqgCheckResultSchema,
  dqgSendResultSchema,
  dqgStatusSummarySchema,
  dqgSyncResultSchema,
  dqgTransactionSchema,
  bePageSchema,
  type DqgBatchInput,
  type DqgCheckResult,
  type DqgDocType,
  type DqgMappingRow,
  type DqgMappingSuggestion,
  type DqgNationalDrug,
  type DqgNationalUnit,
  type DqgSendResult,
  type DqgStatusSummary,
  type DqgSyncResult,
  type DqgTransaction,
  type DqgTxStatus,
  type SaveMappingInput,
} from '@/api/contract'
import { api } from '@/api/client'

/**
 * Hooks liên thông CSDL Dược Quốc gia. Mọi call đi qua /api/integrations/dqg/*
 * của backend mình — KHÔNG BAO GIỜ gọi trực tiếp csdlduoc.com.vn.
 */

const BASE = '/integrations/dqg'
export const KEY_STATUS = ['dqg-status']
const KEY_MAPPINGS = ['dqg-mappings']
const KEY_NATIONAL = ['dqg-national']
export const KEY_TRANSACTIONS = ['dqg-transactions']

/** Phân trang chuẩn BE: `{ hits, total, page, totalPages, limit }`. */
const transactionPageSchema = bePageSchema(dqgTransactionSchema)
/** Danh sách trả mảng trơn; nhận cả dạng phân trang `{ hits }` của BE và quy về mảng. */
const listOf = <T extends z.ZodTypeAny>(item: T) =>
  z.union([z.array(item), bePageSchema(item).transform((p) => p.hits)])
const mappingListSchema = listOf(dqgMappingRowSchema)
const suggestionListSchema = z.array(dqgMappingSuggestionSchema)
/** BE trả `null` cho trường trống; contract dùng `optional`/chuỗi rỗng nên đổi null → bỏ trường / ''. */
const nullsToBlank = (v: unknown) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(
        Object.entries(v).map(([k, x]) => [k, x === null ? (k === 'registrationNumber' || k === 'activeIngredient' || k === 'strength' ? '' : undefined) : x])
      )
    : v
const nationalDrugListSchema = z.preprocess(
  (v) => {
    const list = Array.isArray(v) ? v : v && typeof v === 'object' && 'hits' in v ? (v as { hits: unknown[] }).hits : v
    return Array.isArray(list) ? list.map(nullsToBlank) : list
  },
  z.array(dqgNationalDrugSchema)
)
const nationalUnitListSchema = listOf(dqgNationalUnitSchema)

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Chu kỳ tra lại danh sách khi còn bản ghi đang chờ DQG xử lý. */
const POLL_INTERVAL_MS = 10_000

const isPending = (s: DqgTxStatus) => s === 'accepted' || s === 'processing'

export function useDqgStatus() {
  return useQuery<DqgStatusSummary>({
    queryKey: KEY_STATUS,
    queryFn: async () =>
      dqgStatusSummarySchema.parse((await api.get(`${BASE}/status`)).data),
  })
}

export interface UseDqgMappingsParams {
  q?: string
  onlyUnmapped?: boolean
}

export function useDqgMappings(params: UseDqgMappingsParams) {
  return useQuery<DqgMappingRow[]>({
    queryKey: [...KEY_MAPPINGS, 'list', params],
    queryFn: async () =>
      mappingListSchema.parse((await api.get(`${BASE}/mappings`, { params })).data),
  })
}

/** Gợi ý ghép mã (so khớp chuỗi, không AI). Chỉ chạy khi đã chọn thuốc. */
export function useDqgSuggestions(drugId: string | undefined) {
  return useQuery<DqgMappingSuggestion[]>({
    queryKey: [...KEY_MAPPINGS, 'suggestions', drugId],
    enabled: Boolean(drugId),
    queryFn: async () =>
      suggestionListSchema.parse(
        (await api.get(`${BASE}/mappings/${drugId}/suggestions`)).data
      ),
  })
}

/** Tìm tay trong toàn bộ danh mục thuốc quốc gia khi gợi ý không có cái đúng. */
export function useDqgNationalDrugs(q: string, enabled = true) {
  return useQuery<DqgNationalDrug[]>({
    enabled,
    queryKey: [...KEY_NATIONAL, 'drugs', q],
    queryFn: async () =>
      nationalDrugListSchema.parse(
        (await api.get(`${BASE}/national-drugs`, { params: { q } })).data
      ),
  })
}

export function useDqgNationalUnits() {
  return useQuery<DqgNationalUnit[]>({
    queryKey: [...KEY_NATIONAL, 'units'],
    queryFn: async () =>
      nationalUnitListSchema.parse((await api.get(`${BASE}/national-units`)).data),
  })
}

/** Ghép mã đổi số thuốc chưa ghép → làm mới danh sách ghép mã, trạng thái tổng và danh mục thuốc. */
export function useSaveDqgMapping() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: SaveMappingInput) =>
      dqgMappingRowSchema.parse((await api.put(`${BASE}/mappings`, input)).data),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: KEY_MAPPINGS }),
        qc.invalidateQueries({ queryKey: KEY_STATUS }),
        qc.invalidateQueries({ queryKey: ['drugs'] }),
      ]),
    onError: handledByCaller,
  })
}

export function useSyncMasterData() {
  const qc = useQueryClient()
  return useMutation<DqgSyncResult>({
    mutationFn: async () =>
      dqgSyncResultSchema.parse((await api.post(`${BASE}/master-data/sync`)).data),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: KEY_NATIONAL }),
        qc.invalidateQueries({ queryKey: KEY_MAPPINGS }),
        qc.invalidateQueries({ queryKey: KEY_STATUS }),
        qc.invalidateQueries({ queryKey: ['drug-sync'] }),
      ]),
    onError: handledByCaller,
  })
}

export interface UseDqgTransactionsParams {
  status?: DqgTxStatus
  docType?: DqgDocType
  /** Tìm bản ghi liên thông của đúng một chứng từ (dùng cho khối trạng thái trên chứng từ). */
  docId?: string
  branchId?: string
  /** Mã chứng từ / mã giao dịch DQG. */
  search?: string
  /** Ngày (YYYY-MM-DD), gồm cả hai đầu. */
  from?: string
  to?: string
  page?: number
  limit?: number
}

/**
 * `pollWhilePending`: tra lại mỗi 10s, nhưng CHỈ khi danh sách còn bản ghi
 * `accepted`/`processing`. Kết thúc hết (hoặc chưa có gì) thì dừng, không poll
 * vô hạn. `refetchIntervalInBackground: false` để dừng cả khi tab bị ẩn.
 */
export function useDqgTransactions(
  params: UseDqgTransactionsParams,
  options: { pollWhilePending?: boolean } = {}
) {
  return useQuery({
    queryKey: [...KEY_TRANSACTIONS, 'list', params],
    queryFn: async () =>
      transactionPageSchema.parse(
        (await api.get(`${BASE}/transactions`, { params: { ...params, search: params.search || undefined } })).data
      ),
    refetchInterval: (query) =>
      options.pollWhilePending &&
      query.state.data?.hits.some((t) => isPending(t.status))
        ? POLL_INTERVAL_MS
        : false,
    refetchIntervalInBackground: false,
  })
}

export function useDqgTransaction(id: string | undefined) {
  return useQuery<DqgTransaction>({
    queryKey: [...KEY_TRANSACTIONS, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      dqgTransactionSchema.parse((await api.get(`${BASE}/transactions/${id}`)).data),
  })
}

/** Gửi / tra trạng thái đổi bản ghi và số liệu tổng (chờ, bị từ chối). */
function useInvalidateTransactions() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: KEY_TRANSACTIONS }),
      qc.invalidateQueries({ queryKey: KEY_STATUS }),
    ])
}

/**
 * Gửi lên DQG. Lỗi UNMAPPED_DRUGS (kèm tên thuốc ở `details`) do caller hiển thị.
 * UI chỉ cho gọi khi `not_sent` / `rejected` / `error`.
 */
export function useSendDqgTransaction() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: async (id: string) =>
      dqgTransactionSchema.parse(
        (await api.post(`${BASE}/transactions/${id}/send`)).data
      ),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCheckDqgTransaction() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: async (id: string) =>
      dqgTransactionSchema.parse(
        (await api.post(`${BASE}/transactions/${id}/check`)).data
      ),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/**
 * Làm mới danh sách: `POST /transactions/scan` (quyền `dqg:connect`) chỉ lập phiếu "Đang chờ gửi" từ sổ kho, KHÔNG gửi.
 * Thân phản hồi không dùng; danh sách tải lại sau khi quét.
 */
export function useScanDqgTransactions() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: async () => {
      await api.post(`${BASE}/transactions/scan`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Gửi nhiều phiếu: có `ids` = gửi các phiếu đó; không có = tất cả phiếu chưa gửi (theo `branchId` nếu có). */
export function useSendDqgBatch() {
  const invalidate = useInvalidateTransactions()
  return useMutation<DqgSendResult, unknown, DqgBatchInput>({
    mutationFn: async (input) =>
      dqgSendResultSchema.parse((await api.post(`${BASE}/transactions/send`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Kiểm tra nhiều phiếu đang chờ: có `ids` = các phiếu đó; không có = tất cả phiếu đang chờ (theo `branchId`). */
export function useCheckDqgBatch() {
  const invalidate = useInvalidateTransactions()
  return useMutation<DqgCheckResult, unknown, DqgBatchInput>({
    mutationFn: async (input) =>
      dqgCheckResultSchema.parse((await api.post(`${BASE}/transactions/check`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
