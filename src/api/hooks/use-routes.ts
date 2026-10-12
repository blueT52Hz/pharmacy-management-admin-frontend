import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { routeSchema, type AdministrationRoute, type CreateAdministrationRouteInput } from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['routes']

/** Danh mục Đường dùng — nhỏ, ít đổi. */
export function useRoutes() {
  return useQuery<AdministrationRoute[]>({
    queryKey: KEY,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => z.array(routeSchema).parse((await api.get('/routes')).data),
  })
}

/** Tạo inline từ form hàng hóa. Lỗi (DUPLICATE_NAME/FORBIDDEN) do caller xử lý. */
export function useCreateRoute() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateAdministrationRouteInput) =>
      routeSchema.parse((await api.post('/routes', input)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    // Chặn toast chung của QueryClient — caller toast đúng message.
    onError: () => {},
  })
}
