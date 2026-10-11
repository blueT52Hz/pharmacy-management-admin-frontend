import {
  DOSAGE_FORM_LABELS,
  type DosageForm,
  type DrugCategory,
  type NluFilters,
  type NluSearchResponse,
} from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { normalizeVi } from '@/lib/text'
import { KEYWORD_RULES, STOPWORDS, type RuleEffect } from './nlu-rules'

/**
 * Khớp từ khoá tiếng Việt → bộ lọc. KHÔNG phải NLU thật: không hiểu câu phức
 * hay câu hỏi. Contract (NluSearchResponse) đủ để backend thay bằng LLM mà
 * frontend không phải sửa.
 *
 * Chuẩn hoá bằng normalizeVi TRƯỚC khi khớp nên "giam dau" không dấu vẫn ra.
 */

// "dưới 50 nghìn", "dưới 50k", "rẻ hơn 50", "dưới 50.000 đồng". Chạy trên chuỗi đã bỏ dấu.
const PRICE_RE = /(duoi|re hon)\s+(\d+(?:[.,]\d+)*)\s*(nghin|ngan|k|dong|vnd|d)?(?![a-z0-9])/

function parseAmount(raw: string, unit: string | undefined): number {
  // '50.000' là dấu chấm hàng nghìn kiểu Việt, không phải 50 phẩy 000.
  const n = /^\d{1,3}(\.\d{3})+$/.test(raw)
    ? Number(raw.replaceAll('.', ''))
    : Number(raw.replace(',', '.'))
  if (unit === 'nghin' || unit === 'ngan' || unit === 'k') return Math.round(n * 1000)
  if (unit) return Math.round(n)
  // Không đơn vị: "dưới 50" hiểu là 50 nghìn, "dưới 50000" hiểu là 50.000 đồng.
  return Math.round(n < 1000 ? n * 1000 : n)
}

/**
 * Tiền xử lý trên chuỗi CÒN dấu, vì bỏ dấu xong thì 'tìm' (động từ) lẫn với
 * 'tim' (tim mạch) và 'đa' (đa vitamin) lẫn với 'da' (da liễu).
 */
function stripAmbiguous(q: string): string {
  return q
    .normalize('NFC')
    .toLowerCase()
    .replace(/(^|\s)tìm(\s+kiếm)?(?=\s|$)/g, ' ')
    .replace(/(^|\s)đa(?=\s|$)/g, ' ')
}

interface Tally {
  categoryIds: string[]
  forms: DosageForm[]
  inStock: boolean
  prescription: boolean
  child: boolean
}

function apply(effect: RuleEffect, t: Tally) {
  if (effect.type === 'category' && !t.categoryIds.includes(effect.categoryId)) {
    t.categoryIds.push(effect.categoryId)
  } else if (effect.type === 'dosage') {
    for (const f of effect.forms) if (!t.forms.includes(f)) t.forms.push(f)
  } else if (effect.type === 'inStock') t.inStock = true
  else if (effect.type === 'prescription') t.prescription = true
  else if (effect.type === 'child') t.child = true
}

export function parseVietnameseQuery(
  q: string,
  categories: DrugCategory[]
): NluSearchResponse {
  let work = normalizeVi(stripAmbiguous(q))
  // 'tìm' không dấu đứng đầu câu cũng là động từ ("tim thuoc giam dau"), trừ 'tim mach'.
  work = work.replace(/^\s*tim\s+(kiem\s+)?(?!mach(\s|$))/, ' ')

  const matchedTerms: string[] = []
  const t: Tally = { categoryIds: [], forms: [], inStock: false, prescription: false, child: false }
  let maxPrice: number | undefined

  const price = PRICE_RE.exec(work)
  if (price) {
    const amount = parseAmount(price[2], price[3])
    if (amount > 0) {
      maxPrice = amount
      matchedTerms.push(price[0].trim())
    }
    work = work.replace(price[0], ' ')
  }
  work = ` ${work.replace(/[^a-z0-9]+/g, ' ').trim()} `

  // Cụm dài trước, và cụm đã khớp bị gỡ khỏi chuỗi: 'da day' (dạ dày) không
  // bị 'da' (da liễu) cướp, 'vien nen' không bị 'vien' khớp lần nữa.
  const known = new Set(categories.map((c) => c.id))
  const candidates = KEYWORD_RULES.filter(
    (r) => r.effect.type !== 'category' || known.has(r.effect.categoryId)
  )
    .flatMap((r) => r.phrases.map((display) => ({ display, key: normalizeVi(display), effect: r.effect })))
    .sort((a, b) => b.key.length - a.key.length)

  for (const c of candidates) {
    const needle = ` ${c.key} `
    if (!work.includes(needle)) continue
    work = work.split(needle).join('  ')
    apply(c.effect, t)
    matchedTerms.push(c.display)
  }

  const words = work.split(/\s+/).filter((w) => w && !STOPWORDS.has(w))
  const freeText = words.join(' ')
  // Theo plan: "cho trẻ" thêm vào q để khớp tên/hàm lượng (siro trẻ em...).
  if (t.child) words.push('tre em')

  const filters: NluFilters = {}
  if (words.length > 0) filters.q = words.join(' ')
  if (t.categoryIds.length > 0) filters.categoryIds = t.categoryIds
  if (t.forms.length > 0) filters.dosageForms = t.forms
  if (t.inStock) filters.inStockOnly = true
  if (t.prescription) filters.prescriptionOnly = true
  if (maxPrice !== undefined) filters.maxPrice = maxPrice

  const confidence = matchedTerms.length >= 2 ? 0.9 : matchedTerms.length === 1 ? 0.7 : 0.4
  return {
    filters,
    interpretation: describe(filters, categories, freeText, t.child),
    confidence,
    matchedTerms,
  }
}

/** Một câu tiếng Việt cho người dùng biết hệ thống đã hiểu gì. */
function describe(
  f: NluFilters,
  categories: DrugCategory[],
  freeText: string,
  child: boolean
): string {
  const parts: string[] = []
  const names = (f.categoryIds ?? [])
    .map((id) => categories.find((c) => c.id === id)?.name)
    .filter((n): n is string => Boolean(n))
  if (names.length > 0) parts.push(`nhóm ${names.join(' / ')}`)
  if (f.dosageForms) {
    parts.push(`dạng ${f.dosageForms.map((d) => DOSAGE_FORM_LABELS[d].toLowerCase()).join(', ')}`)
  }
  if (f.inStockOnly) parts.push('còn hàng')
  if (f.prescriptionOnly) parts.push('thuốc kê đơn')
  if (f.maxPrice !== undefined) parts.push(`giá dưới ${formatMoney(f.maxPrice)}`)
  if (freeText) parts.push(`tên hoặc hoạt chất chứa "${freeText}"`)

  let s = parts.length > 0 ? `Tìm thuốc ${parts.join(', ')}` : 'Chưa nhận ra điều kiện nào, hiển thị mọi thuốc'
  if (child) {
    s += '. Lưu ý: thuốc cho trẻ em cần kiểm tra liều theo tuổi và cân nặng'
  }
  return s
}
