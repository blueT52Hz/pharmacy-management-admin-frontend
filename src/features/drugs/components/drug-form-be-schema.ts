import { updateDrugBaseSchema, type updateDrugSchema } from '@/api/contract'

/**
 * Schema form thuốc ở chế độ BE (domain `product` thật). Khác `updateDrugSchema` ở chỗ KHÔNG có
 * `refineDrugInput`: các luật đó gắn với trường BE chưa có (số đăng ký, đường dùng, trackLots, tồn đầu,
 * isControlled, mã DQG, định mức tối đa) mà ô đã bị khoá — giữ lại thì không lưu được. Các trường dược
 * (hoạt chất, hàm lượng, quy cách, dạng bào chế) BE cũng không bắt buộc nên không đòi ở form.
 *
 * Vẫn giữ từ `updateDrugBaseSchema`: tên, nhóm, đơn vị gốc bắt buộc; ≥1 dòng quy đổi; hệ số nguyên > 0;
 * giá bán ≥ 0; định mức tối thiểu nguyên ≥ 0. Mã hàng bắt buộc vì BE không tự sinh mã.
 * (Luật "đơn vị gốc đúng 1 dòng, hệ số 1" do validateConversions kiểm lúc submit.)
 *
 * zod 4 cấm extend trên schema đã refine nên đi từ base chưa refine. Ép kiểu về kiểu của `updateDrugSchema`
 * vì hai schema cùng shape giá trị — form dùng chung một kiểu `UpdateDrugInput`.
 */
export const beUpdateDrugSchema = updateDrugBaseSchema.extend({
  code: updateDrugBaseSchema.shape.code.min(1, 'Thiếu mã hàng'),
}) as unknown as typeof updateDrugSchema
