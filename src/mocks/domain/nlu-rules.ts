import type { DosageForm } from '@/api/contract'

/** Tác động của một cụm từ lên bộ lọc. */
export type RuleEffect =
  | { type: 'category'; categoryId: string }
  | { type: 'dosage'; forms: DosageForm[] }
  | { type: 'inStock' }
  | { type: 'prescription' }
  /** Thêm 'tre em' vào q và nhắc trong interpretation. */
  | { type: 'child' }

export interface KeywordRule {
  /** Viết có dấu cho dễ đọc và để hiện chip; khi khớp sẽ được chuẩn hoá bằng normalizeVi. */
  phrases: string[]
  effect: RuleEffect
}

const cat = (categoryId: string, ...phrases: string[]): KeywordRule => ({
  phrases,
  effect: { type: 'category', categoryId },
})
const form = (forms: DosageForm[], ...phrases: string[]): KeywordRule => ({
  phrases,
  effect: { type: 'dosage', forms },
})

/**
 * Bảng từ khoá — KHÔNG phải NLU thật, chỉ khớp cụm từ tiếng Việt theo bảng.
 * id nhóm khớp seed `drug-categories`; nhóm không còn tồn tại thì rule bị bỏ qua.
 */
export const KEYWORD_RULES: KeywordRule[] = [
  cat('c-giam-dau', 'giảm đau', 'hạ sốt', 'đau đầu'),
  cat('c-khang-sinh', 'kháng sinh', 'nhiễm khuẩn', 'viêm'),
  cat('c-ho-hap', 'ho', 'long đờm', 'khó thở', 'dị ứng'),
  cat('c-tieu-hoa', 'dạ dày', 'tiêu hoá', 'tiêu chảy', 'táo bón'),
  cat('c-tim-mach', 'huyết áp', 'tim', 'tim mạch', 'mỡ máu', 'cholesterol'),
  cat('c-vitamin', 'vitamin', 'bổ', 'canxi', 'khoáng'),
  cat('c-da-lieu', 'da', 'bôi', 'nấm', 'ngứa'),
  cat('c-mat', 'mắt', 'nhỏ mắt'),
  form(['vien-nen'], 'viên nén'),
  form(['vien-nang'], 'viên nang'),
  form(['vien-sui'], 'viên sủi'),
  // 'viên' trơn: mọi dạng viên.
  form(['vien-nen', 'vien-nang', 'vien-sui'], 'viên'),
  form(['siro'], 'siro', 'nước'),
  form(['bot-pha'], 'gói', 'bột pha'),
  form(['kem-boi'], 'kem', 'tuýp'),
  { phrases: ['còn hàng', 'có sẵn', 'còn tồn'], effect: { type: 'inStock' } },
  { phrases: ['kê đơn', 'cần đơn', 'theo đơn'], effect: { type: 'prescription' } },
  { phrases: ['cho trẻ em', 'cho trẻ', 'trẻ em', 'em bé'], effect: { type: 'child' } },
]

/**
 * Từ đệm: bỏ khỏi `q` để câu tự nhiên như "thuốc giảm đau dạng viên" không
 * dồn 'thuoc' và 'dang' vào tìm theo tên (sẽ ra 0 kết quả). Đã chuẩn hoá.
 */
export const STOPWORDS = new Set([
  'thuoc', 'dang', 'loai', 'cho', 'toi', 'can', 'tim', 'kiem', 'mua', 'muon',
  'co', 'la', 'va', 'de', 'nao', 'nhung', 'cac', 'mot', 'giup', 'nhu', 'ma',
  'bi', 'duoc', 'hay', 'a', 'oi', 'nhe',
])
