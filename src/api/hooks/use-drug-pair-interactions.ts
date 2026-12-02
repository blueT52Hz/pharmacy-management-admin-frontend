import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import { api } from '@/api/client'
import { feedRetry } from './use-audit-logs'
import { mappingIngredientSchema, noteSchema, type CatalogQuery } from './use-interaction-catalog'

/** Tra các thuốc tương tác với một thuốc đã chọn (chỉ đọc, phân trang phía BE). */
const drugPairInteractionSchema = z.object({
  /** Hoạt chất của thuốc đã chọn. */
  ingredientA: z.string(),
  /** Hoạt chất của thuốc tương tác. */
  ingredientB: z.string(),
  level: z.string(),
  interaction: z.string().nullable(),
  management: z.string().nullable(),
  noteKey: z.string(),
  note: noteSchema.nullable(),
})

const drugPairHitSchema = z.object({
  registrationNumber: z.string(),
  drugName: z.string(),
  /** Mức cao nhất trong các cặp hoạt chất. */
  level: z.string(),
  interactions: z.array(drugPairInteractionSchema),
  /** Hàng hoá ứng với thuốc; rỗng khi không bật "chỉ hàng hoá". */
  products: z.array(z.object({ code: z.string(), name: z.string() })),
})

const drugPairsPageSchema = bePageSchema(drugPairHitSchema).extend({
  drug: z.object({
    registrationNumber: z.string(),
    drugName: z.string(),
    ingredients: z.array(mappingIngredientSchema),
    inGoods: z.boolean(),
  }),
})

export type DrugPairHit = z.infer<typeof drugPairHitSchema>
export type DrugPairsPage = z.infer<typeof drugPairsPageSchema>

/** Chưa chọn thuốc thì không gọi API. Khoá chung tiền tố `interaction-catalog` để lưu ghi chú ở tab khác làm mới tab này. */
export function useDrugPairInteractions(registrationNumber: string | null, q: CatalogQuery) {
  return useQuery({
    queryKey: ['interaction-catalog', 'drug-pairs', registrationNumber, q],
    enabled: registrationNumber !== null,
    // Chỉ giữ dữ liệu cũ khi vẫn là thuốc đó: không hiện kết quả của thuốc trước như thể của thuốc mới.
    placeholderData: (previous: DrugPairsPage | undefined, previousQuery) =>
      previousQuery?.queryKey[2] === registrationNumber ? previous : undefined,
    retry: feedRetry,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      drugPairsPageSchema.parse(
        (
          await api.get('/interaction-catalog/drug-pairs', {
            signal,
            params: {
              registrationNumber,
              page: q.page,
              limit: q.limit,
              search: q.search || undefined,
              level: q.level || undefined,
              goodsOnly: q.goodsOnly || undefined,
            },
          })
        ).data
      ),
  })
}
