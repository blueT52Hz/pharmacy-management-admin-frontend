import type { LeafletLevel } from '@/api/contract'
import {
  LEAFLET_FIELD_KEYS,
  type BeCatalogDrugDetail,
  type LeafletFieldKey,
} from '@/api/hooks/use-catalog-drugs-be'
import { formatIsoDate } from '@/lib/format-display'
import { formatVnDateTime } from '@/lib/vn-time'

/** Nhãn tiếng Việt của 12 trường lấy từ tờ HDSD, theo thứ tự hiển thị. */
export const LEAFLET_FIELD_LABELS: Record<LeafletFieldKey, string> = {
  dosageFormText: 'Dạng bào chế',
  packagingSpec: 'Quy cách đóng gói',
  indications: 'Chỉ định',
  contraindications: 'Chống chỉ định',
  dosage: 'Liều dùng và cách dùng',
  sideEffects: 'Tác dụng không mong muốn',
  warnings: 'Thận trọng',
  storage: 'Bảo quản',
  interactions: 'Tương tác thuốc',
  pregnancyLactation: 'Phụ nữ có thai và cho con bú',
  overdose: 'Quá liều',
  shelfLife: 'Hạn dùng',
}

/** Ngày (ISO ngày hoặc ISO giờ) → dd/mm/yyyy; trống hoặc sai → '-'. Cắt chuỗi, không qua `new Date` để khỏi lệch ngày. */
export function formatCatalogDate(iso?: string | null): string {
  const m = iso?.match(/^(\d{4}-\d{2}-\d{2})/)
  return m ? formatIsoDate(m[1]) : '-'
}

/** Thời điểm đồng bộ → dd/MM/yyyy HH:mm (giờ VN); trống → '-'. */
export function formatCatalogDateTime(iso?: string | null): string {
  if (!iso) return '-'
  const s = formatVnDateTime(iso)
  return s === '—' || s === '-' ? '-' : s
}

/** Giá trị một trường HDSD: trống/khoảng trắng → '-'. Giữ nguyên xuống dòng. */
export function leafletFieldText(value?: string | null): string {
  return value?.trim() ? value : '-'
}

export type LeafletSection =
  | { kind: 'none' }
  | { kind: 'attached-no-fields' }
  | {
      kind: 'fields'
      heading: string
      fields: { key: LeafletFieldKey; label: string; value: string }[]
    }

/** Dòng "Phiên bản N · gắn ngày dd/mm/yyyy"; thiếu phần nào bỏ phần đó. */
export function leafletVersionLine(leaflet: {
  version?: number | null
  attachedAt?: string | null
}): string {
  const parts: string[] = []
  if (leaflet.version != null) parts.push(`Phiên bản ${leaflet.version}`)
  if (leaflet.attachedAt)
    parts.push(`gắn ngày ${formatCatalogDate(leaflet.attachedAt)}`)
  return parts.join(' · ')
}

/**
 * Chọn nội dung khối "Thông tin từ tờ HDSD":
 * - có `leaflet` → 12 trường (trường null hiện '-');
 * - không có mà level khác NONE → đã gắn nhưng chưa trích trường;
 * - còn lại → chưa có HDSD.
 */
export function leafletSection(
  level: LeafletLevel,
  leaflet: BeCatalogDrugDetail['leaflet']
): LeafletSection {
  if (leaflet) {
    return {
      kind: 'fields',
      heading: leafletVersionLine(leaflet),
      fields: LEAFLET_FIELD_KEYS.map((key) => ({
        key,
        label: LEAFLET_FIELD_LABELS[key],
        value: leafletFieldText(leaflet.fields[key]),
      })),
    }
  }
  return level === 'NONE' ? { kind: 'none' } : { kind: 'attached-no-fields' }
}

const INTERACTIVE =
  'button, a, input, select, textarea, label, [role="menuitem"], [role="checkbox"], [role="button"], [data-no-row-click]'

/**
 * Bấm vào dòng chỉ mở chi tiết khi không trúng phần tử tương tác (nút, link, checkbox, mục menu). Sự kiện từ portal
 * (menu thao tác) vẫn nổi bọt qua cây React nên phải kiểm cả việc phần tử nằm trong dòng.
 */
export function shouldOpenRowDetail(
  target: EventTarget | null,
  row: Element
): boolean {
  if (!(target instanceof Element) || !row.contains(target)) return false
  const hit = target.closest(INTERACTIVE)
  return !hit || !row.contains(hit) || hit === row
}
