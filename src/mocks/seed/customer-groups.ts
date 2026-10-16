import type { CustomerGroup } from '@/api/contract'

export const seedCustomerGroups = (): CustomerGroup[] => [
  { id: 'kg-1', name: 'Khách quen', note: '' },
  { id: 'kg-2', name: 'Bệnh mãn tính', note: 'Mua thuốc định kỳ hằng tháng' },
  { id: 'kg-3', name: 'Khách sỉ / Phòng khám', note: '' },
]
