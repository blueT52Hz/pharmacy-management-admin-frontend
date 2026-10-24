import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { internalUseTypeSchema, type InternalUseType, type InternalUseTypeInput } from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

const KEY = ['internal-use-types']
/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Danh mục loại xuất: BE `/internal-use-type` (domain `internal-use` thật), mock `/internal-use-types`. */
const base = () => (isRealDomain('internal-use') ? '/internal-use-type' : '/internal-use-types')

export function useInternalUseTypes() {
  return useQuery<InternalUseType[]>({
    queryKey: KEY,
    staleTime: 5 * 60_000,
    queryFn: async () => z.array(internalUseTypeSchema).parse((await api.get(base())).data),
  })
}

/** Đổi danh mục → làm mới danh mục + danh sách phiếu (cột Loại xuất hiện tên mới). */
function useRefresh() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: KEY }),
      qc.invalidateQueries({ queryKey: ['internal-uses'] }),
    ])
}

export function useCreateInternalUseType() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (input: InternalUseTypeInput) =>
      internalUseTypeSchema.parse((await api.post(base(), input)).data),
    onSuccess: refresh,
    onError: handledByCaller,
  })
}

export function useUpdateInternalUseType() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: InternalUseTypeInput }) =>
      internalUseTypeSchema.parse((await api.put(`${base()}/${id}`, input)).data),
    onSuccess: refresh,
    onError: handledByCaller,
  })
}

export function useDeleteInternalUseType() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${base()}/${id}`)
    },
    onSuccess: refresh,
    onError: handledByCaller,
  })
}
