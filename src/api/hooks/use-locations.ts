import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { locationSchema, type CreateShelfLocationInput, type ShelfLocation } from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

const KEY = ['locations']

/** Vị trí là thuộc tính của sản phẩm: danh mục BE (`/location`) đi cùng domain `product`, mock là `/locations`. */
const path = () => (isRealDomain('product') ? '/location' : '/locations')

/** Danh mục Vị trí toàn chuỗi. */
export function useLocations() {
  return useQuery<ShelfLocation[]>({
    queryKey: KEY,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => z.array(locationSchema).parse((await api.get(path())).data),
  })
}

/** Tạo inline từ form hàng hóa. Lỗi (trùng tên: mock DUPLICATE_NAME, BE DUPLICATE_CODE; FORBIDDEN) do caller xử lý. */
export function useCreateLocation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateShelfLocationInput) =>
      locationSchema.parse((await api.post(path(), input)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    // Chặn toast chung của QueryClient — caller xử lý lỗi.
    onError: () => {},
  })
}
