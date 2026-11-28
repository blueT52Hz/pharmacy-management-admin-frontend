import { TextField, type DrugForm } from './drug-form-inputs'

/**
 * Mã hàng do hệ thống tự sinh (BE: `SP` + số từ sequence; mock: TH/HH + số) nên ô luôn chỉ đọc.
 * Tạo mới / sao chép: giá trị trống → hiện "Tự động", mã có sau khi lưu (báo trong toast). Sửa: hiện mã hiện tại.
 */
export function DrugFormCodeField({ form }: { form: DrugForm }) {
  return <TextField form={form} name='code' label='Mã hàng' locked placeholder='Tự động' />
}
