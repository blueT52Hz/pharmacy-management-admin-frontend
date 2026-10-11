import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { lotSchema, type Lot } from '@/api/contract'
import { api } from '@/api/client'

/**
 * Danh mục lô (không kèm tồn). Dùng tra số lô/HSD cho truy xuất hoá đơn:
 * KHÔNG dùng /stock vì nó bỏ lô đã bán hết (tồn 0) — đúng lô cần truy xuất.
 */
export function useLots() {
  return useQuery<Lot[]>({
    queryKey: ['lots'],
    staleTime: 60 * 1000,
    queryFn: async () => z.array(lotSchema).parse((await api.get('/lots')).data),
  })
}
