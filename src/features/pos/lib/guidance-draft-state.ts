import type { GuidanceContent, GuidanceItem } from '@/api/contract'

export type GuidanceListSection = 'pairInteractions' | 'diseaseWarnings' | 'foodWarnings'
export type GuidanceSection = 'dosage' | GuidanceListSection

/**
 * Trạng thái duyệt hướng dẫn của nhân viên (hàm thuần, không phụ thuộc UI). `baseline` = bản BE trả lúc mở hộp thoại,
 * dùng để biết một đoạn chữ đã bị sửa so với bản gốc hay chưa (`edited`).
 */
export interface GuidanceDraftState {
  baseline: GuidanceContent
  content: GuidanceContent
  qrEnabled: boolean
}

export function initDraftState(content: GuidanceContent, qrEnabled: boolean): GuidanceDraftState {
  return { baseline: content, content, qrEnabled }
}

function mapItem(
  state: GuidanceDraftState,
  orderItemId: string,
  change: (item: GuidanceItem) => GuidanceItem
): GuidanceDraftState {
  const items = state.content.items.map((item) => (item.orderItemId === orderItemId ? change(item) : item))
  return { ...state, content: { ...state.content, items } }
}

const replaceAt = <T>(list: T[], index: number, change: (entry: T) => T): T[] =>
  list.map((entry, i) => (i === index ? change(entry) : entry))

export function setQrEnabled(state: GuidanceDraftState, enabled: boolean): GuidanceDraftState {
  return { ...state, qrEnabled: enabled }
}

export function toggleItemHidden(state: GuidanceDraftState, orderItemId: string): GuidanceDraftState {
  return mapItem(state, orderItemId, (item) => ({ ...item, hidden: !item.hidden }))
}

/** Áp một thay đổi lên mục thứ `index` của một danh sách con. Viết tường minh từng nhánh để giữ kiểu chặt. */
function changeListEntry(
  item: GuidanceItem,
  section: GuidanceListSection,
  index: number,
  change: <T extends { text: string; edited: boolean; hidden: boolean }>(entry: T) => T
): GuidanceItem {
  switch (section) {
    case 'pairInteractions':
      return { ...item, pairInteractions: replaceAt(item.pairInteractions, index, change) }
    case 'diseaseWarnings':
      return { ...item, diseaseWarnings: replaceAt(item.diseaseWarnings, index, change) }
    case 'foodWarnings':
      return { ...item, foodWarnings: replaceAt(item.foodWarnings, index, change) }
  }
}

/** Ẩn / hiện một mục. `index` bỏ qua với `dosage`. */
export function toggleEntryHidden(
  state: GuidanceDraftState,
  orderItemId: string,
  section: GuidanceSection,
  index = 0
): GuidanceDraftState {
  return mapItem(state, orderItemId, (item) => {
    if (section === 'dosage') {
      return item.dosage ? { ...item, dosage: { ...item.dosage, hidden: !item.dosage.hidden } } : item
    }
    return changeListEntry(item, section, index, (entry) => ({ ...entry, hidden: !entry.hidden }))
  })
}

/** Sửa chữ của một mục. `edited` = chữ khác bản gốc BE trả, hoặc bản gốc vốn đã được chỉnh ở lần duyệt trước. */
export function editEntryText(
  state: GuidanceDraftState,
  orderItemId: string,
  section: GuidanceSection,
  index: number,
  text: string
): GuidanceDraftState {
  const base = state.baseline.items.find((item) => item.orderItemId === orderItemId)
  return mapItem(state, orderItemId, (item) => {
    if (section === 'dosage') {
      if (!item.dosage) return item
      const original = base?.dosage
      const edited = text !== (original?.text ?? '') || Boolean(original?.edited)
      return { ...item, dosage: { ...item.dosage, text, edited } }
    }
    const original = base?.[section][index]
    const edited = text !== (original?.text ?? '') || Boolean(original?.edited)
    return changeListEntry(item, section, index, (entry) => ({ ...entry, text, edited }))
  })
}

export function setSellerNote(state: GuidanceDraftState, text: string): GuidanceDraftState {
  return { ...state, content: { ...state.content, sellerNote: text.trim() ? { text } : null } }
}
