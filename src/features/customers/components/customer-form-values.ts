import type { CreateCustomerInput, Customer } from '@/api/contract'
import { VN_PROVINCES } from '@/lib/vn-provinces'

/** Form trống — `code` rỗng = server tự sinh mã KH; `branchId` điền chi nhánh đang làm việc khi mở form. */
export const EMPTY_CUSTOMER_INPUT: CreateCustomerInput = {
  code: '', name: '', phone: '', email: '', birthday: null, gender: null, address: '', ward: '', province: '',
  groupId: null, note: '', type: 'individual', companyName: '', taxCode: '', idNumber: '', branchId: '',
}

/** KH đang có → giá trị form / body PUT (bỏ id, trạng thái, người/ngày tạo, số liệu bán hàng). */
export function toInput(c: Customer): CreateCustomerInput {
  return {
    code: c.code,
    name: c.name,
    phone: c.phone,
    email: c.email,
    birthday: c.birthday,
    gender: c.gender,
    address: c.address,
    ward: c.ward,
    // Tỉnh ngoài danh sách (dữ liệu cũ) → để trống thay vì làm form không lưu được.
    province: (VN_PROVINCES as readonly string[]).includes(c.province)
      ? (c.province as CreateCustomerInput['province'])
      : '',
    groupId: c.groupId,
    note: c.note,
    type: c.type,
    companyName: c.companyName,
    taxCode: c.taxCode,
    idNumber: c.idNumber,
    branchId: c.branchId,
  }
}
