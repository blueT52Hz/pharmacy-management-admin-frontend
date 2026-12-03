import type {
  Drug,
  DqgMappingRow,
  DqgMappingSuggestion,
  DqgNationalDrug,
} from '@/api/contract'
import { normalizeVi } from '@/lib/text'
import { store } from '@/mocks/store'

const MAX_SUGGESTIONS = 5
const MIN_SCORE = 0.4
/** Tên quá ngắn thì "chứa nhau" gần như luôn đúng → bỏ qua luật 0.4. */
const MIN_CONTAINS_LENGTH = 4

/** Hạ chữ, bỏ dấu, gộp khoảng trắng. */
const norm = (s: string) => normalizeVi(s).replace(/\s+/g, ' ').trim()
/** Hàm lượng: bỏ hẳn khoảng trắng để "500 mg" khớp "500mg". */
const normStrength = (s: string) => normalizeVi(s).replace(/\s+/g, '')
/** Số đăng ký: bỏ khoảng trắng, hoa thường không phân biệt. */
const normReg = (s: string) => s.replace(/\s+/g, '').toUpperCase()

/** Một luật so khớp: điểm cố định và lý do hiện cho người dùng. */
interface MatchRule {
  score: number
  matchedOn: string
  test: (drug: Drug, nat: DqgNationalDrug) => boolean
}

/**
 * Thứ tự = ưu tiên: mỗi thuốc quốc gia chỉ lấy luật khớp ĐẦU TIÊN (điểm cao nhất).
 *
 * KHÔNG dùng AI ở đây, dù nghe có vẻ là chỗ hợp lý: ghép mã sai nghĩa là gửi
 * sai dữ liệu lên hệ thống quốc gia, và không có API sửa. So khớp chuỗi tường
 * minh thì người dùng kiểm được TẠI SAO lại gợi ý như vậy; model thì không.
 */
const RULES: MatchRule[] = [
  {
    score: 1.0,
    matchedOn: 'Trùng số đăng ký',
    test: (d, n) =>
      d.registrationNumber.trim() !== '' &&
      normReg(d.registrationNumber) === normReg(n.registrationNumber),
  },
  {
    score: 0.8,
    matchedOn: 'Trùng tên và hàm lượng',
    test: (d, n) =>
      norm(d.name) === norm(n.name) &&
      normStrength(d.strength) === normStrength(n.strength),
  },
  {
    score: 0.6,
    matchedOn: 'Trùng hoạt chất và hàm lượng',
    test: (d, n) =>
      norm(d.genericName) === norm(n.activeIngredient) &&
      normStrength(d.strength) === normStrength(n.strength),
  },
  {
    score: 0.4,
    matchedOn: 'Tên tương tự',
    test: (d, n) => {
      const a = norm(d.name)
      const b = norm(n.name)
      if (a.length < MIN_CONTAINS_LENGTH || b.length < MIN_CONTAINS_LENGTH) return false
      return a.includes(b) || b.includes(a)
    },
  },
]

/**
 * Gợi ý thuốc quốc gia cho một thuốc của ta, sắp theo điểm giảm dần, tối đa 5,
 * bỏ điểm < 0.4. Hai bản ghi cùng điểm giữ thứ tự theo tên rồi mã để ổn định
 * (người dùng thấy hai ứng viên "ngang nhau" và phải tự chọn).
 */
export function suggestMappings(
  drug: Drug,
  nationalDrugs: DqgNationalDrug[]
): DqgMappingSuggestion[] {
  const out: DqgMappingSuggestion[] = []
  for (const nat of nationalDrugs) {
    const rule = RULES.find((r) => r.test(drug, nat))
    if (!rule || rule.score < MIN_SCORE) continue
    out.push({
      nationalDrugId: nat.nationalDrugId,
      nationalName: nat.name,
      nationalRegistrationNumber: nat.registrationNumber,
      nationalManufacturer: nat.manufacturerName,
      score: rule.score,
      matchedOn: rule.matchedOn,
    })
  }
  return out
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.nationalName.localeCompare(b.nationalName, 'vi') ||
        a.nationalDrugId.localeCompare(b.nationalDrugId)
    )
    .slice(0, MAX_SUGGESTIONS)
}

/** Dòng ghép mã của một thuốc, dựa trên mã đang lưu ở store. */
export function mappingRowOf(drug: Drug): DqgMappingRow {
  const units = store.drugUnitConversions
    .filter((c) => c.drugId === drug.id)
    .map((c) => ({
      unitId: c.unitId,
      unitName: store.units.find((u) => u.id === c.unitId)?.name ?? c.unitId,
      factor: c.factor,
      nationalUnitId: c.nationalUnitId,
      inherited: false,
    }))
  return {
    drugId: drug.id,
    drugCode: drug.code,
    drugName: drug.name,
    genericName: drug.genericName,
    strength: drug.strength,
    registrationNumber: drug.registrationNumber,
    nationalDrugId: drug.nationalDrugId,
    units,
    // Ghép đủ = có mã thuốc VÀ mọi đơn vị đều có mã. Thuốc không có đơn vị
    // nào thì không tính là đủ (không có gì để gửi).
    isFullyMapped:
      Boolean(drug.nationalDrugId) &&
      units.length > 0 &&
      units.every((u) => Boolean(u.nationalUnitId)),
  }
}

/** Số thuốc đang kinh doanh chưa ghép đủ. Thuốc ngừng kinh doanh không tính. */
export const countUnmappedDrugs = (): number =>
  store.drugs.filter(
    (d) => d.type === 'drug' && d.status === 'active' && !mappingRowOf(d).isFullyMapped
  ).length
