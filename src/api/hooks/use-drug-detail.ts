import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  drugBranchStockRowSchema, drugLotRowSchema, drugMovementRowSchema, paginatedSchema,
} from '@/api/contract'
import { api } from '@/api/client'

const movementPage = paginatedSchema(drugMovementRowSchema)
const KEY = 'drug-detail'

/** Thẻ kho — chi nhánh nằm trong key: đổi chi nhánh phải tải lại. */
export function useDrugMovements(drugId: string, branchId: string | null, page: number) {
  return useQuery({
    queryKey: [KEY, drugId, 'movements', branchId, page],
    enabled: Boolean(branchId),
    queryFn: async () =>
      movementPage.parse(
        (await api.get(`/drugs/${drugId}/movements`, { params: { branchId, page, pageSize: 10 } })).data
      ),
  })
}

/** Lô còn tồn của chi nhánh (FEFO). Chỉ tải khi tab Tồn kho thật sự mở. */
export function useDrugLots(drugId: string, branchId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [KEY, drugId, 'lots', branchId],
    enabled: enabled && Boolean(branchId),
    queryFn: async () =>
      z.array(drugLotRowSchema).parse((await api.get(`/drugs/${drugId}/lots`, { params: { branchId } })).data),
  })
}

/** Tồn theo từng chi nhánh user được xem. */
export function useDrugStockByBranch(drugId: string) {
  return useQuery({
    queryKey: [KEY, drugId, 'stock-by-branch'],
    queryFn: async () =>
      z.array(drugBranchStockRowSchema).parse((await api.get(`/drugs/${drugId}/stock-by-branch`)).data),
  })
}
