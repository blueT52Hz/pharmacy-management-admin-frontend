import { isBeMissing, type BeMissingConversionField, type BeMissingDrugField } from '@/api/contract/be-missing-fields'

/**
 * `isBeMissing` theo tên trường dạng chuỗi — để cột/ô/form tra thẳng bằng `name` mà không phải ép kiểu ở từng chỗ.
 * Tên không nằm trong danh sách BE-missing (mã, tên, giá bán…) luôn trả false; mock toàn phần luôn false.
 */
export const isBeMissingName = (field: string): boolean =>
  isBeMissing(field as BeMissingDrugField | BeMissingConversionField)

/** Hậu tố ghi vào CSV cho giá trị minh hoạ. */
export const CSV_ILLUSTRATIVE_SUFFIX = ' (minh hoạ)'
