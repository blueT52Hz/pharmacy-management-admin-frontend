import { getApiError } from '@/lib/get-api-error'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  dqgConnectionListSchema,
  dqgConnectResultSchema,
  type ConnectDqgBranchInput,
  type DqgConnectionList,
  type UpdateDqgChainAccountInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { KEY_STATUS, KEY_TRANSACTIONS } from './use-dqg'

/** Kết nối tài khoản CSDL Dược theo chi nhánh. Mật khẩu chỉ đi một chiều. */

const BASE = '/integrations/dqg/connections'
const KEY_CONNECTIONS = ['dqg-connections']

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useDqgConnections() {
  return useQuery<DqgConnectionList>({
    queryKey: KEY_CONNECTIONS,
    queryFn: async () => dqgConnectionListSchema.parse((await api.get(BASE)).data),
  })
}

/** Kết nối đổi trạng thái giao dịch (skipped, tồn đầu kỳ) → làm mới cả hàng đợi. */
function useInvalidateConnections() {
  const qc = useQueryClient()
  // `['branches']`: ô chọn chi nhánh hiện nhãn "Chưa kết nối CSDL Dược".
  return () =>
    Promise.all(
      [KEY_CONNECTIONS, KEY_STATUS, KEY_TRANSACTIONS, ['branches']].map((queryKey) =>
        qc.invalidateQueries({ queryKey })
      )
    )
}

export function useConnectDqgBranch() {
  const invalidate = useInvalidateConnections()
  return useMutation({
    mutationFn: async (v: { branchId: string; input: ConnectDqgBranchInput }) =>
      dqgConnectResultSchema.parse((await api.post(`${BASE}/${v.branchId}`, v.input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/**
 * Xoá tài khoản chuỗi đã lưu trong hệ thống (không đụng tới tài khoản trên CSDL Dược). Còn chi nhánh đang kết nối → BE trả
 * 1630 (`DQG_CHAIN_ACCOUNT_IN_USE`): nơi gọi hiển thị và dẫn tới màn kết nối chi nhánh.
 */
export function useDeleteDqgChainAccount() {
  const invalidate = useInvalidateConnections()
  return useMutation({
    mutationFn: async () => {
      await api.delete(`${BASE}/chain-account`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDisconnectDqgBranch() {
  const invalidate = useInvalidateConnections()
  return useMutation({
    mutationFn: async (branchId: string) => {
      await api.delete(`${BASE}/${branchId}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateDqgChainAccount() {
  const invalidate = useInvalidateConnections()
  return useMutation({
    // BE đăng nhập thử bằng tài khoản mới rồi mới lưu; thân phản hồi không dùng (danh sách được tải lại).
    mutationFn: async (v: UpdateDqgChainAccountInput) => {
      await api.put(`${BASE}/chain-account`, v)
    },
    onSuccess: invalidate,
    // Lỗi có code BE (1629 / 1621 / 1627...) thường do dữ liệu tài khoản đã đổi: tải lại để mở lại hộp thoại thấy tên mới.
    onError: (error) => {
      if (getApiError(error)) void invalidate()
    },
  })
}

/** Kiểm tra đăng nhập CSDL Dược bằng tên đăng nhập + mật khẩu (không lưu, không cần số GCN). Sai thông tin → 1620. */
export function useTestDqgChainLogin() {
  return useMutation({
    mutationFn: async (v: { username: string; password: string }) => {
      await api.post(`${BASE}/chain-account/test`, v)
    },
    onError: handledByCaller,
  })
}
