import { updateDrugBaseSchema, type updateDrugSchema } from '@/api/contract'

/**
 * Schema form thuốc ở chế độ BE (domain `product` thật). Khác `updateDrugSchema` ở chỗ KHÔNG dùng toàn bộ
 * `refineDrugInput`: BE không bắt buộc số đăng ký, đường dùng, hoạt chất, hàm lượng, quy cách, dạng bào chế —
 * thuốc tạo trước khi BE có các cột này còn trống, đòi ở form thì không sửa được thuốc cũ. Tồn đầu, mã DQG vẫn
 * khoá (BE chưa có) nên luật gắn với chúng cũng bỏ.
 *
 * Vẫn giữ từ `updateDrugBaseSchema`: tên, nhóm, đơn vị gốc bắt buộc; ≥1 dòng quy đổi; hệ số nguyên > 0;
 * giá bán ≥ 0; định mức nguyên ≥ 0. Mã hàng bắt buộc vì BE không tự sinh mã. Thêm: tồn tối đa ≥ tối thiểu;
 * hàng thuốc phải chọn thuốc trong danh mục CSDL Dược (BE bắt buộc `drugId`, DB có CHECK).
 * (Luật "đơn vị gốc đúng 1 dòng, hệ số 1" do validateConversions kiểm lúc submit.)
 *
 * zod 4 cấm extend trên schema đã refine nên đi từ base chưa refine. Ép kiểu về kiểu của `updateDrugSchema`
 * vì hai schema cùng shape giá trị — form dùng chung một kiểu `UpdateDrugInput`.
 */
export const beUpdateDrugSchema = updateDrugBaseSchema
  .extend({ code: updateDrugBaseSchema.shape.code.min(1, 'Thiếu mã hàng') })
  .superRefine((v, ctx) => {
    if (v.maxStock < v.minStock) {
      ctx.addIssue({ code: 'custom', path: ['maxStock'], message: 'Định mức tối đa phải lớn hơn hoặc bằng tối thiểu' })
    }
    if (v.type === 'drug' && !v.catalogDrugId) {
      ctx.addIssue({ code: 'custom', path: ['catalogDrugId'], message: 'Chưa chọn thuốc trong danh mục CSDL Dược' })
    }
  }) as unknown as typeof updateDrugSchema
