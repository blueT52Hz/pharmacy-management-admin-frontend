import type {
  DqgChainAccountRecord,
  DqgConnectionRecord,
} from '@/mocks/domain/dqg-types'
import { toBase64Utf8 } from '@/mocks/lib/base64'

/**
 * Tài khoản sandbox MẪU (không phải tài khoản thật). Username = MST theo hướng
 * dẫn đăng ký CSDL Dược. Hiện lên trang ở chế độ mô phỏng để người xem demo thử.
 */
export const DQG_SANDBOX_ACCOUNTS = [
  { username: '0109876543', password: 'Sandbox@123', label: 'Chuỗi nhà thuốc (cơ sở chính)' },
  { username: '0101234567', password: 'Sandbox@123', label: 'Nhà thuốc bán lẻ' },
  { username: '0107654321', password: 'Sandbox@123', label: 'Cơ sở bán buôn' },
] as const

const SEED_CONNECTED_AT = '2026-10-01T00:00:00.000Z'

/**
 * CN01 kết nối sẵn kiểu chuỗi để luồng gửi liên thông của demo cũ không vỡ
 * (gửi giờ bị chặn khi chi nhánh chưa kết nối). CN02, CN03 chưa kết nối.
 */
export function seedDqgConnections(): {
  connections: DqgConnectionRecord[]
  chainAccount: DqgChainAccountRecord
} {
  const chain = DQG_SANDBOX_ACCOUNTS[0]
  return {
    chainAccount: {
      username: chain.username,
      passwordB64: toBase64Utf8(chain.password),
      token: { accessToken: 'sim-seed-token', expiresAt: SEED_CONNECTED_AT },
      connectedAt: SEED_CONNECTED_AT,
    },
    connections: [
      {
        branchId: 'b1',
        connectionType: 'chain',
        storeId: 'CN01',
        practiceLicenseCode: '01-0123/ĐKKDD-HNO',
        connectedAt: SEED_CONNECTED_AT,
      },
    ],
  }
}
