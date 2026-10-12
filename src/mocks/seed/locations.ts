import type { ShelfLocation } from '@/api/contract'

/** Vị trí dùng chung toàn chuỗi (Spec A2 §5). */
export const seedLocations = (): ShelfLocation[] => [
  { id: 'l-ke-a1', name: 'Kệ A1' },
  { id: 'l-ke-a2', name: 'Kệ A2' },
  { id: 'l-ke-b1', name: 'Kệ B1' },
  { id: 'l-tu-lanh', name: 'Tủ lạnh' },
  { id: 'l-tu-ke-don', name: 'Tủ thuốc kê đơn' },
  { id: 'l-kho-sau', name: 'Kho sau' },
]
