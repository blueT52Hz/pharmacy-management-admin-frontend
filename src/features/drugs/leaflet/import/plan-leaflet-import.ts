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
  /** Số file trong danh sách và tổng dung lượng (byte). */
  fileCount: number
  totalBytes: number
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
    fileCount: 0,
    totalBytes: 0,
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

/** Một file trong danh sách chọn. ZIP kèm `entries` đã đọc (danh mục, không giải nén); file khác thì `entries` bỏ trống. */
export type ImportInput = { name: string; size: number; entries?: ImportEntry[] }

/** Gom entry của 1 ZIP thành các mục dự kiến; `prefix` (tên ZIP + "/") để trống khi cả lô chỉ có 1 file. */
function zipItems(entries: ImportEntry[], prefix: string, limits: ImportLimits): PlanItem[] {
  const items: PlanItem[] = []
  const folders = new Map<string, ImportEntry[]>()
  const rootImages: ImportEntry[] = []
  for (const entry of entries) {
    const name = entry.name.replaceAll('\\', '/')
    if (isJunkEntry(name)) continue
    const doc = docKind(name)
    if (doc) {
      items.push(documentItem(prefix + name, entry.size, doc, limits))
    } else if (IMAGE_EXT.test(name)) {
      const slash = name.lastIndexOf('/')
      if (slash < 0) rootImages.push(entry)
      else folders.set(name.slice(0, slash), [...(folders.get(name.slice(0, slash)) ?? []), entry])
    } else {
      items.push({ source: prefix + name, kind: null, imageCount: 0, status: 'SKIPPED', reason: SKIPPED_MESSAGE })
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
      source: prefix + folder, kind: 'IMAGES', imageCount: images.length, status: reason ? 'ERROR' : 'OK', reason,
    })
  }
  if (rootImages.length > 0) {
    items.push({
      source: prefix + ROOT_IMAGES_SOURCE, kind: 'IMAGES', imageCount: rootImages.length, status: 'ERROR',
      reason: ROOT_IMAGES_MESSAGE,
    })
  }
  return items
}

/**
 * Xem trước cả danh sách file (ZIP và/hoặc PDF/DOCX lẻ), gộp như BE: tổng dung lượng mọi file, số file, chốt an toàn
 * (1000 entry, 300 MiB giải nén) tính gộp mọi ZIP. Có >1 file thì mục từ ZIP mang tiền tố `<tên zip>/`; đúng 1 file thì không.
 */
export function planImport(inputs: ImportInput[], limits: ImportLimits): ImportPlan {
  const blockers: string[] = []
  const prefixed = inputs.length > 1
  const total = inputs.reduce((sum, f) => sum + f.size, 0)
  if (total > limits.maxImportMb * BYTES_PER_MIB) {
    blockers.push(`Tổng dung lượng ${mib(total).toFixed(1)} MiB vượt quá ${limits.maxImportMb} MiB`)
  }
  if (inputs.length > limits.maxImportLeaflets) {
    blockers.push(`Tối đa ${limits.maxImportLeaflets} file mỗi lần (đang chọn ${inputs.length})`)
  }

  const items: PlanItem[] = []
  let entryCount = 0
  let unzipped = 0
  for (const input of inputs) {
    if (input.entries) {
      entryCount += input.entries.length
      // Chỉ cộng entry sẽ dùng (bỏ file rác và thư mục), giống BE.
      unzipped += input.entries.reduce((sum, e) => (isJunkEntry(e.name.replaceAll('\\', '/')) ? sum : sum + e.size), 0)
      items.push(...zipItems(input.entries, prefixed ? `${input.name}/` : '', limits))
      continue
    }
    const kind = docKind(input.name)
    if (kind) items.push(documentItem(input.name, input.size, kind, limits))
    else {
      items.push({
        source: input.name, kind: null, imageCount: 0, status: 'ERROR',
        reason: 'Chỉ nhận ZIP, PDF hoặc DOCX (ảnh phải đưa vào file ZIP)',
      })
      blockers.push(`File ${input.name} không phải ZIP/PDF/DOCX, hãy bỏ khỏi danh sách`)
    }
  }
  if (entryCount > MAX_ZIP_ENTRIES) blockers.push(`Các ZIP có tổng cộng quá ${MAX_ZIP_ENTRIES} mục`)
  if (unzipped > MAX_UNZIPPED_MIB * BYTES_PER_MIB) {
    blockers.push(`Tổng dung lượng sau giải nén vượt quá ${MAX_UNZIPPED_MIB} MiB`)
  }

  const plan = summarize(items, blockers)
  plan.blockers.push(...countBlockers(plan.count, limits))
  return { ...plan, fileCount: inputs.length, totalBytes: total }
}

/** Gom entry trong 1 ZIP (tiện cho test và trường hợp đơn). */
export function planFromZipEntries(entries: ImportEntry[], zipSize: number, limits: ImportLimits): ImportPlan {
  return planImport([{ name: 'zip', size: zipSize, entries }], limits)
}

/** Nhiều file lẻ PDF/DOCX. */
export function planFromFiles(files: ImportEntry[], limits: ImportLimits): ImportPlan {
  return planImport(files, limits)
}

export type ImportTab = 'images' | 'documents'

export const isZip = (name: string) => /\.zip$/i.test(name)

const fileKey = (f: File) => `${f.name}|${f.size}|${f.lastModified}`

/** Lọc file vừa chọn theo tab: tab Ảnh chỉ nhận ZIP; tab PDF/DOCX nhận ZIP, PDF, DOCX. Trả file hợp lệ và lý do từ chối. */
export function filterPicked(picked: File[], tab: ImportTab): { accepted: File[]; rejected: string[] } {
  const accepted: File[] = []
  const rejected: string[] = []
  for (const f of picked) {
    if (isZip(f.name) || (tab === 'documents' && docKind(f.name))) accepted.push(f)
    else if (IMAGE_EXT.test(f.name)) rejected.push(`${f.name}: ảnh lẻ không được nhận, hãy nén vào file ZIP (mỗi thuốc 1 thư mục)`)
    else rejected.push(`${f.name}: ${tab === 'images' ? 'tab này chỉ nhận file ZIP' : 'chỉ nhận ZIP, PDF hoặc DOCX'}`)
  }
  return { accepted, rejected }
}

/** Thêm file vào danh sách cộng dồn, giữ thứ tự chọn, bỏ trùng (cùng tên + dung lượng + ngày sửa). */
export function mergePicked(current: File[], added: File[]): File[] {
  const seen = new Set(current.map(fileKey))
  const next = [...current]
  for (const f of added) {
    const key = fileKey(f)
    if (seen.has(key)) continue
    seen.add(key)
    next.push(f)
  }
  return next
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
