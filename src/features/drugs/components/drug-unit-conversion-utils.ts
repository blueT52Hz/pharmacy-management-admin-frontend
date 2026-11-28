import type { DrugConversionInput } from '@/api/contract'
import { withBaseUnitRow } from './drug-form-values'

/** Đơn vị đã lưu mà đang bị đổi hệ số quy đổi. Hàm thuần để test. */
export function changedSavedUnits(rows: DrugConversionInput[], saved?: Record<string, number>): DrugConversionInput[] {
  if (!saved) return []
  return rows.filter((r) => r.unitId && saved[r.unitId] !== undefined && saved[r.unitId] !== r.factor)
}

/** Giá gợi ý của đơn vị lớn = hệ số × giá đơn vị nhỏ nhất (0 khi chưa đủ dữ liệu). Hàm thuần để test. */
export function suggestedSellPrice(factor: number, basePrice: number | undefined): number {
  if (!basePrice || !Number.isFinite(factor) || factor <= 1) return 0
  return Math.round(factor * basePrice)
}

/**
 * Câu đọc quy cách: "1 hộp gồm 100 viên", thêm "(= 10 vỉ)" khi chia hết cho đơn vị trung gian lớn nhất.
 * Hàm thuần để test.
 */
export function describeConversion(
  unit: string,
  factor: number,
  baseName: string,
  smaller: { name: string; factor: number }[] = []
): string {
  const text = `1 ${unit} gồm ${factor} ${baseName}`
  const mid = smaller
    .filter((s) => s.name && s.factor > 1 && s.factor < factor && factor % s.factor === 0)
    .sort((a, b) => b.factor - a.factor)[0]
  return mid ? `${text} (= ${factor / mid.factor} ${mid.name})` : text
}

/**
 * Bộ quy đổi sau khi đổi đơn vị nhỏ nhất từ `oldId` sang `newId`: dòng gốc cũ đổi luôn đơn vị (giữ giá, mã vạch)
 * thay vì để lại 2 dòng hệ số 1; đơn vị mới đã có dòng hoặc chưa có dòng gốc cũ → như `withBaseUnitRow`. Hàm thuần để test.
 */
export function rowsAfterBaseUnitChange(
  rows: DrugConversionInput[],
  oldId: string | undefined,
  newId: string
): DrugConversionInput[] {
  if (oldId && oldId !== newId && rows.some((r) => r.unitId === oldId) && !rows.some((r) => r.unitId === newId)) {
    return rows.map((r) => (r.unitId === oldId ? { ...r, unitId: newId, factor: 1 } : r))
  }
  return withBaseUnitRow(rows, newId)
}

/** id khối ô chọn đơn vị nhỏ nhất — thẻ "Giá vốn, giá bán" cuộn tới đây khi chưa chọn đơn vị. */
export const BASE_UNIT_FIELD_ID = 'drug-base-unit-field'
/** id nhãn "Đơn vị nhỏ nhất" — gắn aria-labelledby cho ô chọn. */
export const BASE_UNIT_LABEL_ID = 'drug-base-unit-label'

/** Cuộn tới ô chọn đơn vị nhỏ nhất và focus (mở thẻ nếu đang thu gọn). */
export function focusBaseUnitSelect() {
  const field = document.getElementById(BASE_UNIT_FIELD_ID)
  if (!field) return
  const card = field.closest('[data-slot="collapsible"]')
  card?.querySelector<HTMLElement>('[data-slot="collapsible-trigger"][aria-expanded="false"]')?.click()
  // Đợi thẻ mở (bỏ class hidden) rồi mới cuộn/focus được.
  requestAnimationFrame(() => {
    field.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const select = field.querySelector<HTMLElement>('[role="combobox"]')
    if (!select) return
    select.focus({ preventScroll: true })
    // Bấm bằng chuột thì :focus-visible không bật → viền nổi tạm ~1s cho thấy ô cần chọn.
    const ring = ['ring-ring/50', 'ring-[3px]', 'border-ring']
    select.classList.add(...ring)
    setTimeout(() => select.classList.remove(...ring), 1200)
  })
}

/** Giá trị đặc biệt trong ô chọn đơn vị: mở hộp thoại tạo đơn vị mới thay vì chọn. */
export const CREATE_UNIT_VALUE = '__create_unit__'
export const CREATE_UNIT_LABEL = '+ Tạo đơn vị mới…'
