import { useQueryClient } from '@tanstack/react-query'
import { refreshSession } from './use-auth'

/**
 * Sau mọi mutation user/role: số người dùng của role, badge role của user,
 * và quyền của CHÍNH người thao tác đều có thể đổi → làm mới cả ba.
 */
export function useRbacInvalidate() {
  const qc = useQueryClient()
  return async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['roles'] }),
      qc.invalidateQueries({ queryKey: ['users'] }),
    ])
    await refreshSession()
  }
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
export const handledByCaller = () => {}
