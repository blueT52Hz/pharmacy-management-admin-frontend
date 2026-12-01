import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema, type BePage } from '@/api/contract'
import { api } from '@/api/client'
import { feedRetry } from './use-audit-logs'

/**
 * Danh mục tương tác thuốc (màn quản trị): hoạt chất, tương tác hoạt chất–hoạt chất / thức ăn / bệnh — dữ liệu DDInter
 * chỉ đọc, phân trang phía BE (bảng cặp 235 nghìn dòng) — kèm ghi chú của quản trị (cột duy nhất sửa được).
 * Bảng ánh xạ số đăng ký → hoạt chất không có trên màn này. POS (`use-interactions`) không đụng tới.
 */
export type CatalogKind = 'DRUG' | 'PAIR' | 'DISEASE' | 'FOOD'
export type CatalogTab = 'drugs' | 'pairs' | 'diseases' | 'foods'

export const CATALOG_TABS: { value: CatalogTab; kind: CatalogKind; label: string }[] = [
  { value: 'drugs', kind: 'DRUG', label: 'Hoạt chất' },
  { value: 'pairs', kind: 'PAIR', label: 'Hoạt chất – Hoạt chất' },
  { value: 'foods', kind: 'FOOD', label: 'Hoạt chất – Thức ăn' },
  { value: 'diseases', kind: 'DISEASE', label: 'Hoạt chất – Bệnh' },
]

/** Mức độ lọc được. `Unknown` chỉ có ở cặp hoạt chất. */
export const PAIR_LEVELS = ['Major', 'Moderate', 'Minor', 'Unknown'] as const
export const ITEM_LEVELS = ['Major', 'Moderate', 'Minor'] as const
export const LEVEL_LABELS: Record<string, string> = {
  Major: 'Nghiêm trọng',
  Moderate: 'Trung bình',
  Minor: 'Nhẹ',
  Unknown: 'Chưa rõ',
}

export const NOTE_MAX_LENGTH = 2000

export const noteSchema = z.object({
  content: z.string(),
  version: z.number().int(),
  updatedById: z.string(),
  updatedByName: z.string(),
  updatedAt: z.string(),
  /** true = nội dung nguồn đã đổi kể từ lúc lưu ghi chú. */
  stale: z.boolean(),
})
export type CatalogNote = z.infer<typeof noteSchema>

const base = { noteKey: z.string(), note: noteSchema.nullable() }

export const drugRowSchema = z.object({ ...base, ddinterId: z.string(), name: z.string() })
export const pairRowSchema = z.object({
  ...base,
  id: z.number(),
  ddinterIdA: z.string(),
  drugA: z.string(),
  ddinterIdB: z.string(),
  drugB: z.string(),
  level: z.string(),
  interaction: z.string().nullable(),
  management: z.string().nullable(),
})
export const diseaseRowSchema = z.object({
  ...base,
  id: z.number(),
  drugId: z.string(),
  drugName: z.string(),
  severity: z.string(),
  diseaseName: z.string(),
  description: z.string().nullable(),
  references: z.string().nullable(),
})
export const foodRowSchema = z.object({
  ...base,
  id: z.number(),
  drugId: z.string(),
  drugName: z.string(),
  severity: z.string(),
  foodName: z.string(),
  description: z.string().nullable(),
  management: z.string().nullable(),
  mechanism: z.string().nullable(),
  references: z.string().nullable(),
})
export type DrugRow = z.infer<typeof drugRowSchema>
export type PairRow = z.infer<typeof pairRowSchema>
export type DiseaseRow = z.infer<typeof diseaseRowSchema>
export type FoodRow = z.infer<typeof foodRowSchema>

type RowOf = { drugs: DrugRow; pairs: PairRow; diseases: DiseaseRow; foods: FoodRow }

const SCHEMAS = { drugs: drugRowSchema, pairs: pairRowSchema, diseases: diseaseRowSchema, foods: foodRowSchema }

export interface CatalogQuery {
  page: number
  limit: number
  search?: string
  level?: string
}

const KEY = ['interaction-catalog'] as const

/** Một hook cho cả 4 tab: tab nào chưa mở thì `enabled=false`, đổi tab/lọc giữ dữ liệu cũ tới khi có trang mới. */
export function useInteractionCatalog<T extends CatalogTab>(tab: T, q: CatalogQuery, enabled = true) {
  return useQuery({
    queryKey: [...KEY, tab, q],
    enabled,
    placeholderData: keepPreviousData,
    retry: feedRetry,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      bePageSchema(SCHEMAS[tab]).parse(
        (
          await api.get(`/interaction-catalog/${tab}`, {
            signal,
            params: { page: q.page, limit: q.limit, search: q.search || undefined, level: q.level || undefined },
          })
        ).data
      ) as BePage<RowOf[T]>,
  })
}

export interface SaveNoteInput {
  kind: CatalogKind
  refKey: string
  /** Rỗng = xoá ghi chú. */
  content: string
  /** Phiên bản đang xem; 0 nếu dòng chưa có ghi chú. */
  expectedVersion: number
}

/** Lưu/xoá ghi chú. BE trả 1807 (`INTERACTION_NOTE_CONFLICT`) khi có người vừa sửa — nơi gọi hiển thị và tải lại. */
export function useSaveInteractionNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: SaveNoteInput) => {
      const data = (await api.put('/interaction-catalog/notes', input)).data
      return data ? noteSchema.parse(data) : null
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    // Xung đột: danh sách cũ đã sai phiên bản → tải lại để người dùng thấy bản mới.
    onError: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

export const orphanNoteSchema = z.object({
  id: z.string(),
  kind: z.string(),
  refKey: z.string(),
  content: z.string(),
  version: z.number().int(),
  updatedByName: z.string(),
  updatedAt: z.string(),
})
export type OrphanNote = z.infer<typeof orphanNoteSchema>

export const KIND_LABELS: Record<string, string> = {
  DRUG: 'Hoạt chất',
  PAIR: 'Hoạt chất – Hoạt chất',
  FOOD: 'Hoạt chất – Thức ăn',
  DISEASE: 'Hoạt chất – Bệnh',
}

/** Ghi chú không còn dòng gốc: dòng nguồn không còn sau khi nạp lại dữ liệu. Chỉ người có `interaction-note:update`. */
export function useOrphanNotes(page: number, limit: number, enabled = true) {
  return useQuery({
    queryKey: [...KEY, 'orphans', page, limit],
    enabled,
    placeholderData: keepPreviousData,
    retry: feedRetry,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      bePageSchema(orphanNoteSchema).parse(
        (await api.get('/interaction-catalog/orphan-notes', { signal, params: { page, limit } })).data
      ),
  })
}

/** Xoá một ghi chú không còn dòng gốc; lệch phiên bản → 1807 (nơi gọi hiển thị). */
export function useDeleteOrphanNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (n: Pick<OrphanNote, 'id' | 'version'>) => {
      await api.delete(`/interaction-catalog/orphan-notes/${encodeURIComponent(n.id)}`, {
        params: { expectedVersion: n.version },
      })
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: () => {},
  })
}
