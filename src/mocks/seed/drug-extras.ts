import type { Drug } from '@/api/contract'

/** Trường Spec A2 sinh tự động cho hàng seed (không viết tay vào từng dòng seed). */
export type SeedExtraKey =
  | 'barcode' | 'shortName' | 'images' | 'weight' | 'weightUnit'
  | 'locationIds' | 'description' | 'orderNote' | 'createdAt'

const DAY_MS = 86_400_000

/** Vài hàng có đủ trường để demo cột/tìm nâng cao. Ảnh seed để trống (spec §5). */
const SAMPLE: Record<string, Partial<Pick<Drug, SeedExtraKey>>> = {
  'd-001': {
    barcode: '8936014580012', shortName: 'PARA500', weight: 12, weightUnit: 'g',
    description: 'Giảm đau, hạ sốt. Người lớn không dùng quá 4g/ngày.',
    orderNote: 'Đặt theo thùng 50 hộp.',
  },
  'd-002': { barcode: '3400930000011', shortName: 'EFFER500', description: 'Viên sủi, hoà tan trong nước trước khi uống.' },
  'd-005': { barcode: '8936014580029', shortName: 'AMOX500', orderNote: 'Thuốc kê đơn — chỉ đặt khi tồn dưới 5 hộp.' },
  'd-024': { shortName: 'NACL-NM', locationIds: ['l-tu-lanh'], description: 'Bảo quản mát sau khi mở nắp.' },
  'g-001': { barcode: '8936000000014', shortName: 'KT4L', weight: 150, weightUnit: 'g' },
  'g-006': { barcode: '8992000000017', shortName: 'ENSURE400', weight: 400, weightUnit: 'g', description: 'Sữa bột dinh dưỡng cho người lớn.' },
}

/** index % 7 === 6 → không vị trí (để thử lọc "Không có vị trí"). */
function locationsFor(base: Pick<Drug, 'type' | 'isPrescriptionOnly'>, index: number): string[] {
  if (index % 7 === 6) return []
  if (base.type === 'goods') return index % 2 === 0 ? ['l-kho-sau'] : ['l-ke-b1', 'l-kho-sau']
  if (base.isPrescriptionOnly) return ['l-tu-ke-don']
  return [['l-ke-a1'], ['l-ke-a2'], ['l-ke-a1', 'l-kho-sau']][index % 3]
}

export function seedDrugExtras(
  base: Pick<Drug, 'id' | 'type' | 'isPrescriptionOnly'>,
  index: number
): Pick<Drug, SeedExtraKey> {
  // Rải createdAt trong 90 ngày qua, cố định theo thứ tự seed.
  const daysAgo = (index * 13) % 90
  return {
    barcode: '', shortName: '', images: [], weight: undefined, weightUnit: 'g',
    locationIds: locationsFor(base, index), description: '', orderNote: '',
    createdAt: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
    ...SAMPLE[base.id],
  }
}
