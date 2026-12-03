import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { interactionSeveritySchema } from '@/api/contract'
import { api } from '@/api/client'
import { isRealInteractions } from './use-interactions'

const noteBase = { ingredient: z.string(), severity: interactionSeveritySchema, description: z.string() }

/** Kết quả `POST /sales/drug-warnings`: lưu ý bệnh lý / thức ăn theo từng hàng thuốc (tham khảo, không chặn bán). */
const responseSchema = z.array(
  z.object({
    productId: z.string(),
    hasData: z.boolean(),
    diseases: z.array(
      z.object({ ...noteBase, diseaseName: z.string() }).transform(({ diseaseName, ...n }) => ({ ...n, name: diseaseName }))
    ),
    foods: z.array(
      z
        .object({ ...noteBase, foodName: z.string(), management: z.string() })
        .transform(({ foodName, ...n }) => ({ ...n, name: foodName }))
    ),
  })
)

export type DrugSafetyNotes = z.infer<typeof responseSchema>[number]

/** Lưu ý của các thuốc trong giỏ, khoá theo id hàng hoá. Chỉ có ở BE thật. */
export function useDrugSafetyNotes(drugIds: string[]) {
  const ids = [...new Set(drugIds)].sort()
  return useQuery({
    queryKey: ['drug-safety-notes', ids],
    queryFn: async () => {
      const data = responseSchema.parse((await api.post('/sales/drug-warnings', { productIds: ids })).data)
      return new Map(data.map((d) => [d.productId, d]))
    },
    enabled: isRealInteractions() && ids.length > 0,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  })
}
