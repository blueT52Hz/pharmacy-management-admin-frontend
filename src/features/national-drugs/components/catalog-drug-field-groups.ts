import type { LeafletDrugFields } from '@/api/contract'
import type { CatalogDrugFormValues } from './catalog-drug-form-schema'

export type CatalogTextName = Exclude<keyof CatalogDrugFormValues, 'isPrescription' | 'specialControlType'>
type LeafletKey = keyof LeafletDrugFields

/** Các mục nội dung tờ HDSD (thẻ "Nội dung tờ HDSD", ô nhiều dòng), theo thứ tự thường gặp trên tờ hướng dẫn. */
export const LEAFLET_SECTIONS: [CatalogTextName, string][] = [
  ['indications', 'Chỉ định'],
  ['dosage', 'Liều dùng, cách dùng'],
  ['contraindications', 'Chống chỉ định'],
  ['sideEffects', 'Tác dụng không mong muốn'],
  ['warnings', 'Thận trọng'],
  ['interactions', 'Tương tác thuốc'],
  ['pregnancyLactation', 'Phụ nữ có thai và cho con bú'],
  ['overdose', 'Quá liều'],
  ['storage', 'Bảo quản'],
]
export const LEAFLET_SECTION_KEYS = LEAFLET_SECTIONS.map(([key]) => key as LeafletKey)

/** Trường của thẻ "Thông tin thuốc" mà tờ HDSD cũng đọc được (để đối chiếu với thuốc đích). */
export const LEAFLET_INFO_FIELD_LABELS: Partial<Record<CatalogTextName, string>> = {
  registrationNumber: 'Số đăng ký',
  name: 'Tên thuốc',
  ingredients: 'Hoạt chất',
  strength: 'Hàm lượng',
  dosageFormText: 'Dạng bào chế',
  packagingSpec: 'Quy cách đóng gói',
  manufacturerName: 'Hãng sản xuất',
  shelfLife: 'Hạn dùng',
}
export const LEAFLET_INFO_KEYS = Object.keys(LEAFLET_INFO_FIELD_LABELS) as LeafletKey[]
