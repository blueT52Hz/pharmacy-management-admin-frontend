import { dqgModeSchema, type DqgMode, type Session } from '@/api/contract'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'

/** Dùng chung cho các handler /api/integrations/dqg/*. */

export const canWriteDqg = (s: Session) => can(s, 'dqg:write')

/** Gửi / kiểm tra phiếu liên thông: chỉ ADMIN + SUPER_ADMIN (BE `dqg:send`). */
export const canSendDqg = (s: Session) => can(s, 'dqg:send')

export const FORBIDDEN_WRITE = () =>
  apiError(403, 'FORBIDDEN', 'Chỉ quản lý hoặc chủ nhà thuốc được ghép mã thuốc với CSDL Dược Quốc gia')

export const FORBIDDEN_SEND = () =>
  apiError(403, 'FORBIDDEN', 'Chỉ quản trị viên được gửi và kiểm tra phiếu liên thông CSDL Dược Quốc gia')

export const canReadDqg = (s: Session) => can(s, 'dqg:read')

export const FORBIDDEN_READ = () =>
  apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem liên thông CSDL Dược Quốc gia')

/** Chế độ adapter: env của "backend" (ở đây là biến Vite), mặc định mô phỏng. */
export function currentMode(): DqgMode {
  const parsed = dqgModeSchema.safeParse(import.meta.env.VITE_DQG_MODE)
  return parsed.success ? parsed.data : 'simulated'
}

export const DISABLED = () =>
  apiError(409, 'DQG_DISABLED', 'Liên thông CSDL Dược Quốc gia đang tắt')
