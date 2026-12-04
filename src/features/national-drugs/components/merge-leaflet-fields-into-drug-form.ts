import { leafletDrugFieldsSchema, type LeafletDrugFields } from '@/api/contract'
import type { CatalogDrugFormValues } from './catalog-drug-form-schema'

/**
 * Trường tờ HDSD có nội dung thì đè lên form; trường máy không trích được giữ nguyên giá trị đang có. Cờ kê đơn, kiểm
 * soát và các trường không có trên tờ HDSD không đổi.
 */
export function mergeLeafletFieldsIntoDrugForm(
  current: CatalogDrugFormValues,
  leaflet: LeafletDrugFields,
): CatalogDrugFormValues {
  const next = { ...current }
  for (const key of leafletDrugFieldsSchema.keyof().options) {
    const value = leaflet[key]?.trim()
    if (value) next[key] = value
  }
  return next
}
