import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { unitSchema, type Unit } from '@/api/contract'
import { api } from '@/api/client'

export function useUnits() {
  return useQuery<Unit[]>({
    queryKey: ['units'],
    // Danh mục đơn vị gần như không đổi — giữ lâu để đỡ gọi lại.
    staleTime: 5 * 60 * 1000,
    queryFn: async () => z.array(unitSchema).parse((await api.get('/units')).data),
  })
}
