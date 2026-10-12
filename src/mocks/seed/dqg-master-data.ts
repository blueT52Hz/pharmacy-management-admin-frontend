import type { Drug, DqgNationalDrug, DqgNationalUnit } from '@/api/contract'

/** Tên hiển thị của đơn vị gốc, dùng cho cột "Đơn vị" của danh mục quốc gia. */
const UNIT_LABEL: Record<string, string> = {
  'u-vien': 'Viên', 'u-vi': 'Vỉ', 'u-hop': 'Hộp', 'u-chai': 'Chai',
  'u-lo': 'Lọ', 'u-tuyp': 'Tuýp', 'u-ong': 'Ống', 'u-goi': 'Gói',
}

/**
 * Danh mục quốc gia MÔ PHỎNG (phản chiếu một phần GET /master/drugs và
 * GET /master/units của spec v1.1 — xem docs/dqg-field-mapping.md mục 8).
 *
 * Mã `DQG-00001`, `DQG-U01` do ta tự đặt; định dạng id thật CHƯA xác minh
 * (docs/dqg-field-mapping.md, điểm #6).
 */

const nationalId = (n: number) => `DQG-${String(n).padStart(5, '0')}`

/**
 * Cố ý tạo 3 trường hợp khó để màn hình ghép mã có việc thật:
 *  1. d-005, d-017: số đăng ký quốc gia KHÁC của ta (gia hạn/gõ nhầm) →
 *     không ghép được theo số, phải ghép bằng tên.
 *  2. d-008: HAI bản ghi quốc gia cùng tên, khác nhà SX và số đăng ký, và cả
 *     hai đều không trùng số đăng ký của ta → cùng điểm, người dùng tự chọn.
 *  3. d-013: KHÔNG có trong danh mục quốc gia → không ghép được.
 */
const REGISTRATION_OVERRIDE: Record<string, string> = {
  'd-005': 'VD-19876-18',
  'd-017': 'VD-20445-19',
}
const MISSING_IN_NATIONAL = new Set(['d-013'])

/** Thuốc lạ: có trong danh mục quốc gia nhưng nhà thuốc ta không bán. */
const FOREIGN: Omit<DqgNationalDrug, 'nationalDrugId'>[] = [
  { name: 'Metformin 500mg', registrationNumber: 'VD-24001-16', activeIngredient: 'Metformin', strength: '500mg', manufacturerName: 'Stada Việt Nam' },
  { name: 'Gliclazid 80mg', registrationNumber: 'VD-24118-16', activeIngredient: 'Gliclazid', strength: '80mg', manufacturerName: 'Domesco' },
  { name: 'Cetirizin 10mg', registrationNumber: 'VD-24260-16', activeIngredient: 'Cetirizin', strength: '10mg', manufacturerName: 'Pymepharco' },
  { name: 'Salbutamol 2mg', registrationNumber: 'VD-24377-16', activeIngredient: 'Salbutamol', strength: '2mg', manufacturerName: 'Mekophar' },
  { name: 'Domperidon 10mg', registrationNumber: 'VD-24495-16', activeIngredient: 'Domperidon', strength: '10mg', manufacturerName: 'Imexpharm' },
  { name: 'Prednisolon 5mg', registrationNumber: 'VD-24512-16', activeIngredient: 'Prednisolon', strength: '5mg', manufacturerName: 'Traphaco' },
]

/**
 * Dựng danh mục từ thuốc của ta để 24 thuốc (trừ ca "không có") luôn khớp
 * số đăng ký, rồi chèn các ca khó và thuốc lạ.
 */
export function seedDqgNationalDrugs(ourDrugs: Drug[]): DqgNationalDrug[] {
  const out: DqgNationalDrug[] = []
  const push = (d: Omit<DqgNationalDrug, 'nationalDrugId'>) =>
    out.push({ ...d, nationalDrugId: nationalId(out.length + 1) })

  for (const drug of ourDrugs) {
    if (MISSING_IN_NATIONAL.has(drug.id)) continue

    if (drug.id === 'd-008') {
      // Hai bản ghi gần giống; không bản nào trùng 'VD-23455-15' của ta.
      push({
        name: drug.name, registrationNumber: 'VD-23545-15',
        activeIngredient: drug.genericName, strength: drug.strength,
        manufacturerName: drug.manufacturer,
        packaging: drug.packaging, unitName: UNIT_LABEL[drug.baseUnitId],
        countryOfOrigin: drug.countryOfOrigin || undefined,
      })
      push({
        name: drug.name, registrationNumber: 'VD-31208-19',
        activeIngredient: drug.genericName, strength: drug.strength,
        manufacturerName: 'Domesco',
        packaging: drug.packaging, unitName: UNIT_LABEL[drug.baseUnitId],
        countryOfOrigin: drug.countryOfOrigin || undefined,
      })
      continue
    }

    push({
      name: drug.name,
      registrationNumber: REGISTRATION_OVERRIDE[drug.id] ?? drug.registrationNumber,
      activeIngredient: drug.genericName,
      strength: drug.strength,
      manufacturerName: drug.manufacturer,
      packaging: drug.packaging,
      unitName: UNIT_LABEL[drug.baseUnitId],
      countryOfOrigin: drug.countryOfOrigin || undefined,
    })
  }

  FOREIGN.forEach((f) => push({ ...f, packaging: 'Hộp 10 vỉ x 10 viên', unitName: 'Viên', countryOfOrigin: 'Việt Nam' }))
  return out
}

/** Đơn vị tính quốc gia (GET /master/units: chỉ có id và name, spec tr.10). */
export const seedDqgNationalUnits = (): DqgNationalUnit[] =>
  ['Viên', 'Vỉ', 'Hộp', 'Chai', 'Lọ', 'Tuýp', 'Ống', 'Gói'].map((name, i) => ({
    nationalUnitId: `DQG-U${String(i + 1).padStart(2, '0')}`,
    name,
  }))

/** Gắn sẵn mã DQG cho vài thuốc seed (theo số đăng ký) để màn tra cứu có cả dòng "đã có". */
export function linkSeedDrugsToNational(
  drugs: Drug[],
  nationals: DqgNationalDrug[],
  ids: string[]
): void {
  for (const id of ids) {
    const d = drugs.find((x) => x.id === id)
    const n = d && nationals.find((x) => x.registrationNumber === d.registrationNumber)
    if (d && n) d.nationalDrugId = n.nationalDrugId
  }
}
