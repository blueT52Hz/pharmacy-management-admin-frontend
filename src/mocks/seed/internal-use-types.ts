import type { InternalUseType } from '@/api/contract'

const CREATED_AT = '2026-10-01T00:00:00.000Z'

/** 2 loại xuất mặc định của KiotViet. */
export const seedInternalUseTypes = (): InternalUseType[] => [
  { id: 'iut-1', name: 'Xuất văn phòng phẩm, dụng cụ làm việc', createdAt: CREATED_AT },
  { id: 'iut-2', name: 'Xuất vật tư tiêu hao, công cụ dụng cụ', createdAt: CREATED_AT },
]
