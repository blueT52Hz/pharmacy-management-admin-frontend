import { MAX_STOCK_DEFAULT, type Drug, type DrugUnitConversion } from '@/api/contract'
import { seedDrugExtras, type SeedExtraKey } from './drug-extras'
import { packagingOf, ROUTE_BY_FORM } from './drug-seed-derivations'

interface SeedConversion {
  unitId: string
  factor: number
  allowLooseSale: boolean
  sellPrice: number
  barcode?: string
}

interface SeedDrug
  extends Omit<
    Drug,
    'id' | 'status' | 'type' | 'trackLots' | 'routeId' | 'packaging' | 'minStock' | 'maxStock' | SeedExtraKey
  > {
  id: string
  conversions: SeedConversion[]
}

/** Bộ quy đổi hay gặp: hộp 10 vỉ x 10 viên. */
const hop10vi10vien = (
  pVien: number,
  pVi: number,
  pHop: number
): SeedConversion[] => [
  { unitId: 'u-vien', factor: 1, allowLooseSale: true, sellPrice: pVien },
  { unitId: 'u-vi', factor: 10, allowLooseSale: true, sellPrice: pVi },
  { unitId: 'u-hop', factor: 100, allowLooseSale: true, sellPrice: pHop },
]

/** Hộp 2 vỉ x 10 viên — hay dùng cho kháng sinh. */
const hop2vi10vien = (
  pVien: number,
  pVi: number,
  pHop: number
): SeedConversion[] => [
  { unitId: 'u-vien', factor: 1, allowLooseSale: true, sellPrice: pVien },
  { unitId: 'u-vi', factor: 10, allowLooseSale: true, sellPrice: pVi },
  { unitId: 'u-hop', factor: 20, allowLooseSale: true, sellPrice: pHop },
]

/** Hàng đơn vị đơn: chai, lọ, tuýp, gói — chỉ bán nguyên cái. */
const donLe = (unitId: string, price: number): SeedConversion[] => [
  { unitId, factor: 1, allowLooseSale: true, sellPrice: price },
]

const DRUGS: SeedDrug[] = [
  {
    id: 'd-001', code: 'TH0001', name: 'Paracetamol 500mg',
    genericName: 'Paracetamol', strength: '500mg', dosageForm: 'vien-nen',
    manufacturer: 'Dược Hậu Giang', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-18021-12', categoryId: 'c-giam-dau',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: hop10vi10vien(500, 4800, 45000),
  },
  {
    id: 'd-002', code: 'TH0002', name: 'Efferalgan 500mg',
    genericName: 'Paracetamol', strength: '500mg', dosageForm: 'vien-sui',
    manufacturer: 'UPSA SAS', countryOfOrigin: 'Pháp',
    registrationNumber: 'VN-17543-13', categoryId: 'c-giam-dau',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: [
      { unitId: 'u-vien', factor: 1, allowLooseSale: true, sellPrice: 3000 },
      { unitId: 'u-hop', factor: 16, allowLooseSale: true, sellPrice: 45000 },
    ],
  },
  {
    id: 'd-003', code: 'TH0003', name: 'Panadol Extra',
    genericName: 'Paracetamol, Caffeine', strength: '500mg + 65mg',
    dosageForm: 'vien-nen', manufacturer: 'Sanofi', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-25871-16', categoryId: 'c-giam-dau',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: hop10vi10vien(1200, 11000, 100000),
  },
  {
    id: 'd-004', code: 'TH0004', name: 'Ibuprofen 400mg',
    genericName: 'Ibuprofen', strength: '400mg', dosageForm: 'vien-nen',
    manufacturer: 'Traphaco', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-21004-14', categoryId: 'c-giam-dau',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: hop10vi10vien(800, 7500, 70000),
  },
  {
    id: 'd-005', code: 'TH0005', name: 'Amoxicillin 500mg',
    genericName: 'Amoxicillin', strength: '500mg', dosageForm: 'vien-nang',
    manufacturer: 'Imexpharm', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-19876-13', categoryId: 'c-beta-lactam',
    baseUnitId: 'u-vien', isPrescriptionOnly: true, isControlled: false,
    conversions: hop10vi10vien(1500, 14000, 130000),
  },
  {
    id: 'd-006', code: 'TH0006', name: 'Augmentin 625mg',
    genericName: 'Amoxicillin, Acid clavulanic', strength: '500mg + 125mg',
    dosageForm: 'vien-nen', manufacturer: 'GlaxoSmithKline',
    countryOfOrigin: 'Anh', registrationNumber: 'VN-20134-16',
    categoryId: 'c-beta-lactam', baseUnitId: 'u-vien',
    isPrescriptionOnly: true, isControlled: false,
    conversions: [
      { unitId: 'u-vien', factor: 1, allowLooseSale: true, sellPrice: 18000 },
      { unitId: 'u-vi', factor: 7, allowLooseSale: true, sellPrice: 122000 },
      { unitId: 'u-hop', factor: 14, allowLooseSale: true, sellPrice: 240000 },
    ],
  },
  {
    id: 'd-007', code: 'TH0007', name: 'Azithromycin 500mg',
    genericName: 'Azithromycin', strength: '500mg', dosageForm: 'vien-nen',
    manufacturer: 'Pymepharco', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-22117-15', categoryId: 'c-khang-sinh',
    baseUnitId: 'u-vien', isPrescriptionOnly: true, isControlled: false,
    conversions: [
      { unitId: 'u-vien', factor: 1, allowLooseSale: true, sellPrice: 12000 },
      { unitId: 'u-hop', factor: 3, allowLooseSale: true, sellPrice: 34000 },
    ],
  },
  {
    id: 'd-008', code: 'TH0008', name: 'Cefixime 200mg',
    genericName: 'Cefixime', strength: '200mg', dosageForm: 'vien-nang',
    manufacturer: 'Domesco', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-23455-15', categoryId: 'c-beta-lactam',
    baseUnitId: 'u-vien', isPrescriptionOnly: true, isControlled: false,
    conversions: hop2vi10vien(5500, 53000, 104000),
  },
  {
    id: 'd-009', code: 'TH0009', name: 'Smecta',
    genericName: 'Diosmectite', strength: '3g', dosageForm: 'bot-pha',
    manufacturer: 'Beaufour Ipsen', countryOfOrigin: 'Pháp',
    registrationNumber: 'VN-18234-14', categoryId: 'c-tieu-hoa',
    baseUnitId: 'u-goi', isPrescriptionOnly: false, isControlled: false,
    conversions: [
      { unitId: 'u-goi', factor: 1, allowLooseSale: true, sellPrice: 4500 },
      { unitId: 'u-hop', factor: 30, allowLooseSale: true, sellPrice: 125000 },
    ],
  },
  {
    id: 'd-010', code: 'TH0010', name: 'Oresol',
    genericName: 'Glucose, Natri clorid, Kali clorid', strength: '27,9g',
    dosageForm: 'bot-pha', manufacturer: 'Dược Hà Tây',
    countryOfOrigin: 'Việt Nam', registrationNumber: 'VD-16789-12',
    categoryId: 'c-tieu-hoa', baseUnitId: 'u-goi',
    isPrescriptionOnly: false, isControlled: false,
    conversions: [
      { unitId: 'u-goi', factor: 1, allowLooseSale: true, sellPrice: 3000 },
      { unitId: 'u-hop', factor: 20, allowLooseSale: true, sellPrice: 55000 },
    ],
  },
  {
    id: 'd-011', code: 'TH0011', name: 'Berberin 10mg',
    genericName: 'Berberin clorid', strength: '10mg', dosageForm: 'vien-nen',
    manufacturer: 'Dược Nam Hà', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-14567-11', categoryId: 'c-tieu-hoa',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: [
      { unitId: 'u-vien', factor: 1, allowLooseSale: true, sellPrice: 200 },
      { unitId: 'u-lo', factor: 100, allowLooseSale: true, sellPrice: 18000 },
    ],
  },
  {
    id: 'd-012', code: 'TH0012', name: 'Omeprazole 20mg',
    genericName: 'Omeprazole', strength: '20mg', dosageForm: 'vien-nang',
    manufacturer: 'Stada Việt Nam', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-20998-14', categoryId: 'c-tieu-hoa',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: hop2vi10vien(1800, 17000, 33000),
  },
  {
    id: 'd-013', code: 'TH0013', name: 'Terpin Codein',
    genericName: 'Terpin hydrat, Codein', strength: '100mg + 5mg',
    dosageForm: 'vien-nen', manufacturer: 'Dược Hậu Giang',
    countryOfOrigin: 'Việt Nam', registrationNumber: 'VD-17234-12',
    categoryId: 'c-ho-hap', baseUnitId: 'u-vien',
    isPrescriptionOnly: true, isControlled: true,
    conversions: hop10vi10vien(900, 8500, 80000),
  },
  {
    id: 'd-014', code: 'TH0014', name: 'Acetylcystein 200mg',
    genericName: 'Acetylcystein', strength: '200mg', dosageForm: 'bot-pha',
    manufacturer: 'Dược Bidiphar', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-19445-13', categoryId: 'c-ho-hap',
    baseUnitId: 'u-goi', isPrescriptionOnly: false, isControlled: false,
    conversions: [
      { unitId: 'u-goi', factor: 1, allowLooseSale: true, sellPrice: 1500 },
      { unitId: 'u-hop', factor: 30, allowLooseSale: true, sellPrice: 42000 },
    ],
  },
  {
    id: 'd-015', code: 'TH0015', name: 'Ambroxol siro 15mg/5ml',
    genericName: 'Ambroxol', strength: '15mg/5ml', dosageForm: 'siro',
    manufacturer: 'Dược Hậu Giang', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-21567-14', categoryId: 'c-ho-hap',
    baseUnitId: 'u-chai', isPrescriptionOnly: false, isControlled: false,
    conversions: donLe('u-chai', 28000),
  },
  {
    id: 'd-016', code: 'TH0016', name: 'Loratadin 10mg',
    genericName: 'Loratadin', strength: '10mg', dosageForm: 'vien-nen',
    manufacturer: 'Traphaco', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-18990-13', categoryId: 'c-ho-hap',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: hop10vi10vien(600, 5500, 50000),
  },
  {
    id: 'd-017', code: 'TH0017', name: 'Amlodipin 5mg',
    genericName: 'Amlodipin', strength: '5mg', dosageForm: 'vien-nen',
    manufacturer: 'Domesco', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-20445-14', categoryId: 'c-tim-mach',
    baseUnitId: 'u-vien', isPrescriptionOnly: true, isControlled: false,
    conversions: hop2vi10vien(700, 6800, 13000),
  },
  {
    id: 'd-018', code: 'TH0018', name: 'Losartan 50mg',
    genericName: 'Losartan kali', strength: '50mg', dosageForm: 'vien-nen',
    manufacturer: 'Stada Việt Nam', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-22890-15', categoryId: 'c-tim-mach',
    baseUnitId: 'u-vien', isPrescriptionOnly: true, isControlled: false,
    conversions: hop2vi10vien(1500, 14500, 28000),
  },
  {
    id: 'd-019', code: 'TH0019', name: 'Atorvastatin 20mg',
    genericName: 'Atorvastatin', strength: '20mg', dosageForm: 'vien-nen',
    manufacturer: 'Pymepharco', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-23112-15', categoryId: 'c-tim-mach',
    baseUnitId: 'u-vien', isPrescriptionOnly: true, isControlled: false,
    conversions: hop2vi10vien(2500, 24000, 47000),
  },
  {
    id: 'd-020', code: 'TH0020', name: 'Vitamin C 500mg',
    genericName: 'Acid ascorbic', strength: '500mg', dosageForm: 'vien-nen',
    manufacturer: 'Dược Hà Tây', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-15678-11', categoryId: 'c-vitamin',
    baseUnitId: 'u-vien', isPrescriptionOnly: false, isControlled: false,
    conversions: [
      { unitId: 'u-vien', factor: 1, allowLooseSale: true, sellPrice: 300 },
      { unitId: 'u-lo', factor: 100, allowLooseSale: true, sellPrice: 25000 },
    ],
  },
  {
    id: 'd-021', code: 'TH0021', name: 'Vitamin 3B',
    genericName: 'Vitamin B1, B6, B12', strength: '125mg + 125mg + 125mcg',
    dosageForm: 'vien-nang', manufacturer: 'Dược Hậu Giang',
    countryOfOrigin: 'Việt Nam', registrationNumber: 'VD-19234-13',
    categoryId: 'c-vitamin', baseUnitId: 'u-vien',
    isPrescriptionOnly: false, isControlled: false,
    conversions: hop10vi10vien(700, 6500, 60000),
  },
  {
    id: 'd-022', code: 'TH0022', name: 'Calci D3',
    genericName: 'Calci carbonat, Vitamin D3', strength: '500mg + 200IU',
    dosageForm: 'vien-nen', manufacturer: 'Mediplantex',
    countryOfOrigin: 'Việt Nam', registrationNumber: 'VD-21778-14',
    categoryId: 'c-vitamin', baseUnitId: 'u-vien',
    isPrescriptionOnly: false, isControlled: false,
    conversions: hop2vi10vien(1200, 11500, 22000),
  },
  {
    id: 'd-023', code: 'TH0023', name: 'Ketoconazol kem 2%',
    genericName: 'Ketoconazol', strength: '2%', dosageForm: 'kem-boi',
    manufacturer: 'Dược Bidiphar', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-20112-14', categoryId: 'c-da-lieu',
    baseUnitId: 'u-tuyp', isPrescriptionOnly: false, isControlled: false,
    conversions: donLe('u-tuyp', 22000),
  },
  {
    id: 'd-024', code: 'TH0024', name: 'Natri clorid 0,9% nhỏ mắt',
    genericName: 'Natri clorid', strength: '0,9%', dosageForm: 'thuoc-nho-mat',
    manufacturer: 'Dược Hà Tây', countryOfOrigin: 'Việt Nam',
    registrationNumber: 'VD-14233-11', categoryId: 'c-mat',
    baseUnitId: 'u-lo', isPrescriptionOnly: false, isControlled: false,
    conversions: donLe('u-lo', 6000),
  },
]

/** Tách seed thành 2 bảng: drugs và conversions, giống cấu trúc lưu thật. */
export function seedDrugs(): {
  drugs: Drug[]
  conversions: DrugUnitConversion[]
} {
  const drugs: Drug[] = []
  const conversions: DrugUnitConversion[] = []

  for (const [index, d] of DRUGS.entries()) {
    const { conversions: convs, ...rest } = d
    drugs.push({
      ...rest,
      status: 'active',
      type: 'drug',
      trackLots: true,
      routeId: rest.dosageForm ? ROUTE_BY_FORM[rest.dosageForm] : undefined,
      packaging: packagingOf(convs, rest.baseUnitId),
      minStock: 0,
      maxStock: MAX_STOCK_DEFAULT,
      ...seedDrugExtras({ id: d.id, type: 'drug', isPrescriptionOnly: rest.isPrescriptionOnly }, index),
    })
    convs.forEach((c, i) => {
      conversions.push({ ...c, id: `${d.id}-c${i + 1}`, drugId: d.id })
    })
  }

  return { drugs, conversions }
}
