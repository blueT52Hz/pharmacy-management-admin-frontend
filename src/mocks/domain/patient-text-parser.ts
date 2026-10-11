import type { ParsedPatient, PatientProfile } from '@/api/contract'
import { normalizeVi } from '@/lib/text'

/**
 * Tách câu mô tả bệnh nhân tiếng Việt → hồ sơ. KHÔNG phải NLU thật: khớp từ
 * khoá trong từng đoạn (ngăn bởi dấu phẩy, chấm phẩy, dấu chấm, xuống dòng).
 *
 * Làm theo TOKEN chứ không theo chuỗi, để biết chính xác từ nào chưa hiểu và
 * trả lại đúng chữ người dùng gõ (còn dấu) trong `unrecognized`.
 *
 * Hàm thuần: đầu vào là dữ liệu sức khoẻ, không log, không lưu.
 */

interface Segment {
  raw: string[]
  norm: string[]
  used: boolean[]
}

/** Bệnh nền: chỉ để NHẬN RA và báo "chưa có luật", chưa sinh cảnh báo nào. */
const CONDITIONS: { label: string; phrases: string[] }[] = [
  { label: 'Tăng huyết áp', phrases: ['cao huyet ap', 'tang huyet ap', 'huyet ap cao'] },
  { label: 'Đái tháo đường', phrases: ['tieu duong', 'dai thao duong'] },
  { label: 'Hen phế quản', phrases: ['hen phe quan', 'hen suyen', 'hen'] },
  { label: 'Suy thận', phrases: ['suy than', 'benh than'] },
  { label: 'Bệnh gan', phrases: ['suy gan', 'xo gan', 'benh gan', 'viem gan'] },
  { label: 'Viêm loét dạ dày', phrases: ['viem loet da day', 'loet da day', 'viem da day', 'dau da day'] },
  { label: 'Bệnh tim', phrases: ['suy tim', 'benh tim'] },
  { label: 'Động kinh', phrases: ['dong kinh'] },
]

const PREGNANT = ['dang mang thai', 'mang thai', 'co thai', 'co bau', 'dang bau', 'thai phu', 'bau']
const BREASTFEEDING = ['dang cho con bu', 'cho con bu', 'cho bu']
const FEMALE = ['phu nu', 'be gai', 'nu', 'chi']
const MALE = ['dan ong', 'be trai', 'ong', 'anh']
const NEGATIONS = ['khong', 'chua']
/** Từ đệm: còn sót lại cũng không tính là "chưa hiểu". */
const STOPWORDS = new Set(['va', 'la', 'bi', 'co', 'dang', 'nguoi', 'benh', 'nhan', 'khach', 'hang', 'thi', 'hien', 'tai'])

function toSegment(text: string): Segment {
  // '/' ngăn hai dị ứng ("tôm/cua") như chữ 'và'.
  const raw = text.replace(/\//g, ' và ').split(/\s+/).filter(Boolean)
  return {
    raw,
    norm: raw.map((t) => normalizeVi(t).replace(/[^a-z0-9]/g, '')),
    used: raw.map(() => false),
  }
}

/** Tìm cụm (đã bỏ dấu) chưa bị dùng; khớp thì đánh dấu và trả vị trí đầu, không khớp trả -1. */
function take(seg: Segment, phrase: string): number {
  const words = phrase.split(' ')
  outer: for (let i = 0; i + words.length <= seg.norm.length; i++) {
    for (let k = 0; k < words.length; k++) {
      if (seg.used[i + k] || seg.norm[i + k] !== words[k]) continue outer
    }
    for (let k = 0; k < words.length; k++) seg.used[i + k] = true
    return i
  }
  return -1
}

const takeAny = (seg: Segment, phrases: string[]) => phrases.some((p) => take(seg, p) >= 0)

/** '45 tuổi', '45t', '45tuoi', '8 tháng tuổi' (→ 0). */
function takeAge(seg: Segment): number | undefined {
  const { norm, used } = seg
  for (let i = 0; i < norm.length; i++) {
    const m = /^(\d{1,3})(tuoi|t)?$/.exec(norm[i])
    if (!m || used[i]) continue
    const n = Number(m[1])
    let span = 0
    if (m[2]) span = 1
    else if (norm[i + 1] === 'tuoi') span = 2
    else if (norm[i + 1] === 'thang' && norm[i + 2] === 'tuoi') span = 3
    if (span === 0 || n > 120) continue
    for (let k = 0; k < span; k++) used[i + k] = true
    return span === 3 ? 0 : n
  }
  return undefined
}

/**
 * Một từ đơn mơ hồ khi đã bỏ dấu, nhận theo điều kiện ngữ cảnh:
 * - 'nam' sau một con số là "năm" (tiểu đường 5 năm), không phải giới tính;
 * - 'ba' trước 'tuổi'/'tháng' là số ba (ba tuổi), không phải "bà".
 */
function takeGuarded(
  seg: Segment,
  word: string,
  reject: (prev: string | undefined, next: string | undefined) => boolean
): boolean {
  for (let i = 0; i < seg.norm.length; i++) {
    if (seg.used[i] || seg.norm[i] !== word) continue
    if (reject(seg.norm[i - 1], seg.norm[i + 1])) continue
    seg.used[i] = true
    return true
  }
  return false
}

const takeMale = (seg: Segment) =>
  takeAny(seg, MALE) || takeGuarded(seg, 'nam', (prev) => /^\d+$/.test(prev ?? ''))

const takeFemale = (seg: Segment) =>
  takeAny(seg, FEMALE) ||
  takeGuarded(seg, 'ba', (_, next) => next === 'tuoi' || next === 'thang')

/** undefined: không nhắc tới; true/false: có thai / không (chưa) có thai. */
function takePregnancy(seg: Segment): boolean | undefined {
  for (const p of PREGNANT) {
    const at = take(seg, p)
    if (at < 0) continue
    if (at > 0 && NEGATIONS.includes(seg.norm[at - 1])) {
      seg.used[at - 1] = true
      return false
    }
    return true
  }
  return undefined
}

/** 'dị ứng (với) tôm và penicillin' → ['tôm', 'penicillin']. Dừng ở token đã được ý khác dùng. */
function takeAllergies(seg: Segment): string[] {
  const out: string[] = []
  const { norm, raw, used } = seg
  for (let i = 0; i + 1 < norm.length; i++) {
    if (used[i] || norm[i] !== 'di' || norm[i + 1] !== 'ung') continue
    used[i] = used[i + 1] = true
    let j = i + 2
    if (norm[j] === 'voi') used[j++] = true
    let cur: string[] = []
    const flush = () => {
      if (cur.length) out.push(cur.join(' '))
      cur = []
    }
    for (; j < norm.length && !used[j]; j++) {
      used[j] = true
      if (norm[j] === 'va' || norm[j] === 'hoac') flush()
      else if (norm[j]) cur.push(raw[j].replace(/[^\p{L}\p{N}%-]/gu, ''))
    }
    flush()
  }
  return out
}

export function parsePatientText(text: string): ParsedPatient {
  const profile: PatientProfile = {}
  const recognized: string[] = []
  const unrecognized: string[] = []
  const conditions = new Set<string>()
  const allergies: string[] = []

  // Dấu chấm giữa hai chữ số ("1.5") không phải dấu ngắt câu.
  const segments = text.split(/[,;\n]|\.(?!\d)/).map((s) => s.trim()).filter(Boolean)

  for (const part of segments) {
    const seg = toSegment(part)

    const age = takeAge(seg)
    if (age !== undefined && profile.ageYears === undefined) profile.ageYears = age
    if (!profile.sex && takeFemale(seg)) profile.sex = 'female'
    if (!profile.sex && takeMale(seg)) profile.sex = 'male'
    const pregnant = takePregnancy(seg)
    if (pregnant !== undefined) profile.isPregnant = pregnant
    if (takeAny(seg, BREASTFEEDING)) profile.isBreastfeeding = true
    for (const c of CONDITIONS) if (takeAny(seg, c.phrases)) conditions.add(c.label)
    // Dị ứng chạy SAU cùng: nó nuốt mọi token chưa dùng phía sau 'dị ứng'.
    for (const a of takeAllergies(seg)) {
      if (!allergies.some((x) => normalizeVi(x) === normalizeVi(a))) allergies.push(a)
    }

    const leftover = seg.raw.filter((_, i) => !seg.used[i] && seg.norm[i] && !STOPWORDS.has(seg.norm[i]))
    if (leftover.length > 0) unrecognized.push(leftover.join(' '))
  }

  if (profile.sex) recognized.push(profile.sex === 'female' ? 'Nữ' : 'Nam')
  if (profile.ageYears !== undefined) {
    recognized.push(profile.ageYears === 0 ? 'Dưới 1 tuổi' : `${profile.ageYears} tuổi`)
  }
  if (profile.isPregnant !== undefined) recognized.push(profile.isPregnant ? 'Đang có thai' : 'Không có thai')
  if (profile.isBreastfeeding) recognized.push('Đang cho con bú')
  if (conditions.size > 0) {
    profile.conditions = [...conditions]
    recognized.push(...profile.conditions)
  }
  if (allergies.length > 0) {
    profile.allergies = allergies
    recognized.push(...allergies.map((a) => `Dị ứng: ${a}`))
  }

  return { profile, recognized, unrecognized }
}
