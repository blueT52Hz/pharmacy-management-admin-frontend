import { MAX_STOCK_DEFAULT, type Drug, type DrugUnitConversion } from '@/api/contract'
import { seedDrugExtras } from './drug-extras'

type GoodsSeed = Pick<
  Drug,
  'id' | 'code' | 'name' | 'categoryId' | 'baseUnitId' | 'trackLots' | 'manufacturer' | 'countryOfOrigin' | 'packaging'
> & {
  minStock?: number
  conversions: Omit<DrugUnitConversion, 'id' | 'drugId'>[]
}

/** Hàng hóa thường (spec §6): 2 hàng theo lô (TPCN, sữa), 4 hàng không lô có tồn đầu. */
const GOODS: GoodsSeed[] = [
  { id: 'g-001', code: 'HH0001', name: 'Khẩu trang y tế 4 lớp', categoryId: 'c-vat-tu', baseUnitId: 'u-cai', trackLots: false, manufacturer: 'Nam Anh', countryOfOrigin: 'Việt Nam', packaging: 'Hộp 50 cái', minStock: 200,
    conversions: [
      { unitId: 'u-cai', factor: 1, allowLooseSale: true, sellPrice: 1000 },
      { unitId: 'u-hop', factor: 50, allowLooseSale: true, sellPrice: 40000 },
    ] },
  { id: 'g-002', code: 'HH0002', name: 'Nhiệt kế điện tử Microlife MT200', categoryId: 'c-thiet-bi', baseUnitId: 'u-cai', trackLots: false, manufacturer: 'Microlife', countryOfOrigin: 'Thụy Sĩ', packaging: 'Hộp 1 cái', minStock: 5,
    conversions: [{ unitId: 'u-cai', factor: 1, allowLooseSale: true, sellPrice: 120000 }] },
  { id: 'g-003', code: 'HH0003', name: 'Bông y tế Bạch Tuyết 100g', categoryId: 'c-vat-tu', baseUnitId: 'u-goi', trackLots: false, manufacturer: 'Bông Bạch Tuyết', countryOfOrigin: 'Việt Nam', packaging: 'Gói 100g',
    conversions: [{ unitId: 'u-goi', factor: 1, allowLooseSale: true, sellPrice: 25000 }] },
  { id: 'g-004', code: 'HH0004', name: 'Băng cá nhân Urgo', categoryId: 'c-vat-tu', baseUnitId: 'u-mieng', trackLots: false, manufacturer: 'Urgo', countryOfOrigin: 'Thái Lan', packaging: 'Hộp 100 miếng',
    conversions: [
      { unitId: 'u-mieng', factor: 1, allowLooseSale: true, sellPrice: 800 },
      { unitId: 'u-hop', factor: 100, allowLooseSale: true, sellPrice: 70000 },
    ] },
  { id: 'g-005', code: 'HH0005', name: 'Blackmores Vitamin C 500mg', categoryId: 'c-tpcn', baseUnitId: 'u-vien', trackLots: true, manufacturer: 'Blackmores', countryOfOrigin: 'Úc', packaging: 'Lọ 60 viên',
    conversions: [
      { unitId: 'u-vien', factor: 1, allowLooseSale: false, sellPrice: 6000 },
      { unitId: 'u-lo', factor: 60, allowLooseSale: true, sellPrice: 330000 },
    ] },
  { id: 'g-006', code: 'HH0006', name: 'Sữa Ensure Gold 400g', categoryId: 'c-dinh-duong', baseUnitId: 'u-hop', trackLots: true, manufacturer: 'Abbott', countryOfOrigin: 'Singapore', packaging: 'Hộp 400g',
    conversions: [{ unitId: 'u-hop', factor: 1, allowLooseSale: true, sellPrice: 520000 }] },
]

export function seedGoods(): { drugs: Drug[]; conversions: DrugUnitConversion[] } {
  const drugs: Drug[] = []
  const conversions: DrugUnitConversion[] = []
  for (const [i, { conversions: convs, minStock, ...g }] of GOODS.entries()) {
    drugs.push({
      ...g,
      type: 'goods',
      genericName: '', strength: '', registrationNumber: '',
      isPrescriptionOnly: false, isControlled: false,
      minStock: minStock ?? 0, maxStock: MAX_STOCK_DEFAULT,
      status: 'active',
      // index tiếp sau 24 thuốc để createdAt/vị trí không trùng nhịp với thuốc.
      ...seedDrugExtras({ id: g.id, type: 'goods', isPrescriptionOnly: false }, 24 + i),
    })
    convs.forEach((c, k) => conversions.push({ ...c, id: `${g.id}-c${k + 1}`, drugId: g.id }))
  }
  return { drugs, conversions }
}
