import { BYTES_PER_MIB, type LeafletUploadLimits } from '@/api/contract'

/**
 * Xem trước lô nhập HDSD hàng loạt: áp đúng quy tắc của BE (`POST /drug-leaflet-draft/import`) lên danh sách entry
 * để người dùng biết trước thuốc nào được tạo, mục nào lỗi/bỏ qua. Hàm thuần, không đụng file thật.
 */

export type ImportLimits = Pick<
  LeafletUploadLimits,
  'maxImages' | 'maxImageMb' | 'maxDocumentMb' | 'maxImportLeaflets' | 'maxImportMb'
>

/** Chốt an toàn cố định của BE (không cấu hình). */
export const MAX_ZIP_ENTRIES = 1000
export const MAX_UNZIPPED_MIB = 300

export const ROOT_IMAGES_SOURCE = '(thư mục gốc của ZIP)'
const ROOT_IMAGES_MESSAGE = 'Ảnh phải nằm trong thư mục, mỗi thư mục là 1 thuốc'
const TAB_DOCUMENTS_HINT = 'ZIP có PDF/DOCX nhưng không có thư mục ảnh: tab "PDF / DOCX" phù hợp hơn, hệ thống vẫn nhận file ở đây'
const SKIPPED_MESSAGE = 'Không phải ảnh, PDF hoặc DOCX'

export type ImportEntry = { name: string; size: number }
export type PlanItemKind = 'IMAGES' | 'PDF' | 'DOCX'
export type PlanItem = {
  source: string
  kind: PlanItemKind | null
  imageCount: number
  /** OK = sẽ tạo bản nháp; ERROR = BE sẽ ghi mục lỗi; SKIPPED = BE bỏ qua. */
  status: 'OK' | 'ERROR' | 'SKIPPED'
  reason: string | null
}
export type ImportPlan = {
  items: PlanItem[]
  /** Số thuốc sẽ được tạo (mục OK). */
  count: number
  errors: number
  skipped: number
  /** Lý do chặn gửi (rỗng = gửi được). */
  blockers: string[]
  /** Gợi ý nhẹ, không chặn gửi. */
  hints: string[]
}

const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif)$/i
const JUNK_NAMES = new Set(['thumbs.db', 'desktop.ini'])

const naturalCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })
const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1)
const docKind = (name: string): 'PDF' | 'DOCX' | null =>
  /\.pdf$/i.test(name) ? 'PDF' : /\.docx$/i.test(name) ? 'DOCX' : null

/** Thư mục, `__MACOSX/`, file bắt đầu bằng `.`, Thumbs.db, desktop.ini: BE bỏ qua hẳn, không tính là mục nào. */
export function isJunkEntry(name: string): boolean {
  if (name.endsWith('/')) return true
  const parts = name.split('/')
  if (parts.includes('__MACOSX')) return true
  const base = parts[parts.length - 1]
  return base.startsWith('.') || JUNK_NAMES.has(base.toLowerCase())
}

const mib = (bytes: number) => bytes / BYTES_PER_MIB

function summarize(items: PlanItem[], blockers: string[]): ImportPlan {
  const sorted = [...items].sort((a, b) => naturalCompare(a.source, b.source))
  const count = sorted.filter((i) => i.status === 'OK').length
  return {
    items: sorted,
    count,
    errors: sorted.filter((i) => i.status === 'ERROR').length,
    skipped: sorted.filter((i) => i.status === 'SKIPPED').length,
    blockers,
    hints: [],
  }
}

function documentItem(source: string, size: number, kind: 'PDF' | 'DOCX', limits: ImportLimits): PlanItem {
  const tooBig = size > limits.maxDocumentMb * BYTES_PER_MIB
  return {
    source, kind, imageCount: 0,
    status: tooBig ? 'ERROR' : 'OK',
    reason: tooBig ? `Vượt quá ${limits.maxDocumentMb} MiB mỗi tài liệu` : null,
  }
}

/** Chặn chung: số thuốc hợp lệ phải trong khoảng 1..maxImportLeaflets. */
function countBlockers(count: number, limits: ImportLimits): string[] {
  if (count === 0) return ['Không có thuốc hợp lệ nào để tải lên']
  if (count > limits.maxImportLeaflets) {
    return [`Tối đa ${limits.maxImportLeaflets} thuốc mỗi lần (đang có ${count})`]
  }
  return []
}

/** Gom entry trong ZIP thành các thuốc dự kiến. `zipSize` = dung lượng file ZIP (kiểm `maxImportMb`). */
export function planFromZipEntries(entries: ImportEntry[], zipSize: number, limits: ImportLimits): ImportPlan {
  const blockers: string[] = []
  if (zipSize > limits.maxImportMb * BYTES_PER_MIB) blockers.push(`File ZIP vượt quá ${limits.maxImportMb} MiB`)
  if (entries.length > MAX_ZIP_ENTRIES) blockers.push(`ZIP có quá ${MAX_ZIP_ENTRIES} mục`)
  // Chỉ cộng entry sẽ dùng (bỏ file rác và thư mục), giống BE.
  const unzipped = entries.reduce((sum, e) => (isJunkEntry(e.name.replaceAll('\\', '/')) ? sum : sum + e.size), 0)
  if (unzipped > MAX_UNZIPPED_MIB * BYTES_PER_MIB) blockers.push(`Tổng dung lượng sau giải nén vượt quá ${MAX_UNZIPPED_MIB} MiB`)

  const items: PlanItem[] = []
  const folders = new Map<string, ImportEntry[]>()
  const rootImages: ImportEntry[] = []
  for (const entry of entries) {
    const name = entry.name.replaceAll('\\', '/')
    if (isJunkEntry(name)) continue
    const doc = docKind(name)
    if (doc) {
      items.push(documentItem(name, entry.size, doc, limits))
    } else if (IMAGE_EXT.test(name)) {
      const slash = name.lastIndexOf('/')
      if (slash < 0) rootImages.push(entry)
      else folders.set(name.slice(0, slash), [...(folders.get(name.slice(0, slash)) ?? []), entry])
    } else {
      items.push({ source: name, kind: null, imageCount: 0, status: 'SKIPPED', reason: SKIPPED_MESSAGE })
    }
  }

  for (const [folder, images] of folders) {
    const oversize = images.find((i) => i.size > limits.maxImageMb * BYTES_PER_MIB)
    const reason =
      images.length > limits.maxImages
        ? `Có ${images.length} ảnh, vượt quá ${limits.maxImages} ảnh mỗi thuốc`
        : oversize
          ? `Ảnh ${baseName(oversize.name)} vượt quá ${limits.maxImageMb} MiB`
          : null
    items.push({
      source: folder, kind: 'IMAGES', imageCount: images.length, status: reason ? 'ERROR' : 'OK', reason,
    })
  }
  if (rootImages.length > 0) {
    items.push({
      source: ROOT_IMAGES_SOURCE, kind: 'IMAGES', imageCount: rootImages.length, status: 'ERROR',
      reason: ROOT_IMAGES_MESSAGE,
    })
  }

  const plan = summarize(items, blockers)
  plan.blockers.push(...countBlockers(plan.count, limits))
  return plan
}

/** Chọn nhiều file lẻ: mỗi PDF/DOCX là 1 thuốc; đuôi khác phải bỏ đi vì BE từ chối cả lô. */
export function planFromFiles(files: ImportEntry[], limits: ImportLimits): ImportPlan {
  const blockers: string[] = []
  const items: PlanItem[] = []
  for (const file of files) {
    const kind = docKind(file.name)
    if (kind) {
      items.push(documentItem(file.name, file.size, kind, limits))
    } else {
      items.push({
        source: file.name, kind: null, imageCount: 0, status: 'ERROR',
        reason: 'Chỉ nhận PDF hoặc DOCX (ảnh phải đưa vào file ZIP)',
      })
    }
  }
  if (items.some((i) => i.kind === null)) blockers.push('Có file không phải PDF/DOCX, hãy bỏ các file đó khỏi danh sách')
  const total = files.reduce((sum, f) => sum + f.size, 0)
  if (total > limits.maxImportMb * BYTES_PER_MIB) {
    blockers.push(`Tổng dung lượng ${mib(total).toFixed(1)} MiB vượt quá ${limits.maxImportMb} MiB`)
  }
  const plan = summarize(items, blockers)
  plan.blockers.push(...countBlockers(plan.count, limits))
  return plan
}

export type ImportTab = 'images' | 'documents'

const isZip = (name: string) => /\.zip$/i.test(name)

/** Kiểm lựa chọn file theo tab trước khi đọc: trả lý do không hợp lệ, hoặc `zip` cho biết cần đọc ZIP hay không. */
export function checkImportSelection(names: string[], tab: ImportTab): { zip: boolean; error: string | null } {
  const zips = names.filter(isZip)
  if (names.length === 0) return { zip: false, error: 'Chọn file để nhập' }
  if (tab === 'images') {
    if (names.length !== 1 || zips.length !== 1) return { zip: false, error: 'Tab này chỉ nhận đúng 1 file ZIP' }
    return { zip: true, error: null }
  }
  if (zips.length > 0 && names.length > 1) {
    return { zip: false, error: 'Chọn 1 file ZIP, hoặc nhiều file PDF/DOCX, không trộn lẫn' }
  }
  return { zip: zips.length === 1, error: null }
}

/**
 * Tab Ảnh: ZIP không có thư mục ảnh nào thì báo rõ thay vì chỉ "không có thuốc"; ZIP có PDF/DOCX thì không chặn
 * (BE vẫn nhận) và chỉ gợi ý.
 */
export function withTabHint(plan: ImportPlan, tab: ImportTab): ImportPlan {
  if (tab !== 'images') return plan
  if (plan.items.some((i) => i.kind === 'IMAGES')) return plan
  if (plan.count > 0) return { ...plan, hints: [TAB_DOCUMENTS_HINT] }
  return {
    ...plan,
    blockers: ['ZIP không có thư mục ảnh nào (cần ảnh .jpg, .png, .webp, .heic, .heif nằm trong thư mục)', ...plan.blockers],
  }
}
