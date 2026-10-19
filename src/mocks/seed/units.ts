import type { Unit } from '@/api/contract'

/** Đơn vị trong store mock. Xoá mềm như BE: `deletedAt` ẩn khỏi `/api/unit` nhưng các mock khác vẫn tra được tên. */
export type StoredUnit = Unit & { deletedAt?: string }

const unit = (id: string, code: string, name: string): StoredUnit => ({ id, code, name, note: null })

export const seedUnits = (): StoredUnit[] => [
  unit('u-vien', 'VIEN', 'Viên'),
  unit('u-vi', 'VI', 'Vỉ'),
  unit('u-hop', 'HOP', 'Hộp'),
  unit('u-chai', 'CHAI', 'Chai'),
  unit('u-lo', 'LO', 'Lọ'),
  unit('u-tuyp', 'TUYP', 'Tuýp'),
  unit('u-ong', 'ONG', 'Ống'),
  unit('u-goi', 'GOI', 'Gói'),
  unit('u-cai', 'CAI', 'Cái'),
  unit('u-mieng', 'MIENG', 'Miếng'),
]
