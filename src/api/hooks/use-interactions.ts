import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import {
  checkInteractionsResponseSchema,
  type CheckInteractionsRequest,
  type CheckInteractionsResponse,
  type VerifyPasswordInput,
} from '@/api/contract'
import { fromBeSafetyCheck } from '@/api/adapters/be-safety-adapter'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Domain `interactions` thật: kiểm tra + duyệt qua BE (`/sales/*`), dữ liệu DDInter của service TTT-BE. */
export const isRealInteractions = () => isRealDomain('interactions')

/**
 * Kiểm tra tương tác. Dùng useMutation (không useQuery): POST có body và màn
 * hình tự quyết thời điểm gọi (debounce). Cũng vì thế `patient` — dữ liệu sức
 * khoẻ — không bao giờ nằm trong queryKey hay bị cache.
 *
 * BE thật chỉ kiểm tra theo thuốc trong giỏ (chưa dùng bối cảnh bệnh nhân).
 */
export function useCheckInteractions() {
  return useMutation<CheckInteractionsResponse, Error, CheckInteractionsRequest>({
    mutationFn: async (input) => {
      if (isRealInteractions()) {
        const lines = input.lines?.map((l) => ({ productId: l.drugId, ...(l.group ? { forWhom: l.group } : {}) }))
        return fromBeSafetyCheck((await api.post('/sales/safety-check', { productIds: input.drugIds, lines })).data)
      }
      return checkInteractionsResponseSchema.parse((await api.post('/ai/drug-interactions', input)).data)
    },
    onError: handledByCaller,
  })
}

/** Nhập lại mật khẩu trước khi ghi đè cảnh báo major (chế độ mock). Sai mật khẩu → 401 INVALID_PASSWORD. */
export function useVerifyPassword() {
  return useMutation<void, Error, VerifyPasswordInput>({
    mutationFn: async (input) => {
      await api.post('/auth/verify-password', input)
    },
    onError: handledByCaller,
  })
}

export type InteractionApprovalInput = {
  productIds: string[]
  lines?: { productId: string; forWhom?: string }[]
  branchId?: string
  /** Cặp cần duyệt; bỏ trống = duyệt thủ công / mọi cảnh báo đang chặn. */
  approvalKeys?: string[]
  /** Bỏ trống cả hai = người đăng nhập (có quyền) tự duyệt. */
  username?: string
  password?: string
  reason: string
}

const interactionApprovalSchema = z.object({
  approvalToken: z.string(),
  expiresAt: z.string(),
  approver: z.object({ userId: z.string(), fullName: z.string() }),
  approvalKeys: z.array(z.string()),
  warningIds: z.array(z.string()),
  manual: z.boolean(),
})
export type InteractionApproval = z.infer<typeof interactionApprovalSchema>

/**
 * Duyệt tại quầy (BE thật): người đăng nhập có quyền chỉ cần lý do, người khác gửi tài khoản + mật khẩu CỦA DƯỢC SĨ
 * → phiếu duyệt có hạn 10 phút, gửi kèm khi lập/sửa đơn. Sai tài khoản hoặc không có quyền → 1806.
 */
export function useApproveInteraction() {
  return useMutation<InteractionApproval, Error, InteractionApprovalInput>({
    mutationFn: async (input) =>
      interactionApprovalSchema.parse((await api.post('/sales/interaction-approvals', input)).data),
    onError: handledByCaller,
  })
}
