import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { routeSchema, type AdministrationRoute, type CreateAdministrationRouteInput } from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

const KEY = ['routes']

/** Đường dùng đi kèm sản phẩm: danh mục BE (`/route`) cùng domain `product`, mock là `/routes`. */
const path = () => (isRealDomain('product') ? '/route' : '/routes')

/** Danh mục Đường dùng — nhỏ, ít đổi. */
export function useRoutes() {
  return useQuery<AdministrationRoute[]>({
    queryKey: KEY,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => z.array(routeSchema).parse((await api.get(path())).data),
  })
}

/** Tạo inline từ form hàng hóa. Lỗi (trùng tên: mock DUPLICATE_NAME, BE DUPLICATE_CODE; FORBIDDEN) do caller xử lý. */
export function useCreateRoute() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateAdministrationRouteInput) =>
      routeSchema.parse((await api.post(path(), input)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    // Chặn toast chung của QueryClient — caller toast đúng message.
    onError: () => {},
  })
}
