import { isRealDomain, type MockDomain } from '@/api/real-domains'

export type SettingsPageId =
  | 'profile'
  | 'products'
  | 'purchase'
  | 'customers'
  | 'ocr'
  | 'ai'
  | 'dqg'
  | 'payment'
  | 'support'
  | 'account'
  | 'appearance'

/** Nơi giá trị của một màn Cài đặt thực sự được lưu. */
export type SettingsStorage = 'database' | 'mock' | 'browser'

export const SETTINGS_STORAGE_LABELS: Record<Exclude<SettingsStorage, 'database'>, string> = {
  mock: 'Dữ liệu giả - chưa lưu vào DB',
  browser: 'Chỉ lưu trên trình duyệt này',
}

/** Màn nào gọi API của domain nào; domain đang mock thì màn đó chưa lưu vào DB. Hồ sơ chỉ xem nên bỏ trống. */
const PAGE_DOMAINS: Record<Exclude<SettingsPageId, 'appearance'>, readonly MockDomain[]> = {
  profile: [],
  products: ['store-settings'],
  purchase: ['store-settings', 'purchase-expense-type'],
  customers: ['store-settings'],
  ocr: ['system-setting'],
  ai: ['system-setting'],
  dqg: ['system-setting'],
  payment: ['sales-order'],
  support: ['interaction-catalog'],
  account: ['auth'],
}

/** Mock đang trả lời thay backend (cùng điều kiện với `startMocks` và danh sách handler mock). */
export function isUsingMock(domain: MockDomain): boolean {
  return import.meta.env.VITE_ENABLE_MOCKS !== 'false' && !isRealDomain(domain)
}

export function getSettingsStorage(page: SettingsPageId): SettingsStorage {
  if (page === 'appearance') return 'browser'
  return PAGE_DOMAINS[page].some(isUsingMock) ? 'mock' : 'database'
}

/** Đường dẫn là màn Cài đặt đang chạy dữ liệu giả - các menu dùng để ẩn mục đó đi. */
export function isMockSettingsUrl(url: string): boolean {
  if (!url.startsWith('/settings/')) return false
  return getSettingsStorage(url.slice('/settings/'.length) as SettingsPageId) === 'mock'
}
