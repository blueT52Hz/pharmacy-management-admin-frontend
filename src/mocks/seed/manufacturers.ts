import type { Manufacturer } from '@/api/contract'
import { seedDrugs } from './drugs'
import { seedGoods } from './goods'

/** Nhà sản xuất trong store mock. Xoá mềm như BE: `deletedAt` ẩn khỏi `/api/manufacturer`. */
export type StoredManufacturer = Manufacturer & { deletedAt?: string }

/**
 * Dựng từ các chuỗi `manufacturer` khác nhau của thuốc/hàng hoá seed (Drug.manufacturer vẫn là chuỗi tên).
 * Quốc gia lấy từ `countryOfOrigin` của thuốc đầu tiên có tên đó; mã để trống (như dữ liệu BE thật).
 */
export function seedManufacturers(): StoredManufacturer[] {
  const countryByName = new Map<string, string>()
  for (const d of [...seedDrugs().drugs, ...seedGoods().drugs]) {
    const name = d.manufacturer.trim()
    if (name && !countryByName.has(name)) countryByName.set(name, d.countryOfOrigin.trim())
  }
  return [...countryByName].map(([name, country], i) => ({
    id: `m-${i + 1}`,
    code: null,
    name,
    country: country || null,
    address: null,
    note: null,
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
  }))
}
