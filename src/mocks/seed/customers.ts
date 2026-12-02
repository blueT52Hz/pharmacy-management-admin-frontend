import type { Customer } from '@/api/contract'

type SeedRow = Pick<Customer, 'id' | 'name'> & Partial<Omit<Customer, 'id' | 'name'>>

const rows: SeedRow[] = [
  { id: 'k-01', name: 'Nguyễn Thị Lan', phone: '0912345678', address: '12 Nguyễn Trãi', province: 'Hà Nội', email: 'lan.nguyen@gmail.com', birthday: '1985-03-12', gender: 'female', groupId: 'kg-1' },
  { id: 'k-02', name: 'Trần Văn Minh', phone: '0987654321', address: '45 Lê Lợi', province: 'Hà Nội', birthday: '1970-12-28', gender: 'male', groupId: 'kg-2' },
  { id: 'k-03', name: 'Lê Thị Hoa', phone: '0901122334', address: '78 Trần Phú', province: 'Hà Nội', birthday: '1992-01-03', gender: 'female' },
  { id: 'k-04', name: 'Phạm Văn Dũng', phone: '0934455667', gender: 'male' },
  { id: 'k-05', name: 'Hoàng Thị Mai', phone: '0945566778', address: '23 Cầu Giấy', province: 'Hà Nội', email: 'maihoang@yahoo.com', gender: 'female', groupId: 'kg-1' },
  { id: 'k-06', name: 'Vũ Văn Hùng', phone: '0956677889', gender: 'male' },
  {
    id: 'k-07', name: 'Đặng Thị Thu', phone: '0967788990', address: '56 Xuân Thủy', province: 'Hà Nội', gender: 'female', groupId: 'kg-3',
    type: 'company', companyName: 'Phòng khám Đa khoa Xuân Thủy', taxCode: '0109876543',
  },
  { id: 'k-08', name: 'Bùi Văn Nam', phone: '0978899001', gender: 'male' },
  {
    id: 'k-09', name: 'Ngô Thị Hạnh', phone: '0989900112', address: '90 Quang Trung', province: 'Hà Nội', birthday: '1958-07-20', gender: 'female', groupId: 'kg-2',
    note: 'Khách quen, mua thuốc huyết áp hàng tháng',
  },
  { id: 'k-10', name: 'Dương Văn Tuấn', phone: '0990011223', gender: 'male' },
  // SĐT luôn bắt buộc (khoá tra cứu toàn chuỗi) nên khách lẻ mẫu cũng có SĐT riêng.
  { id: 'k-11', name: 'Khách lẻ', phone: '0911000011' },
  { id: 'k-12', name: 'Khách lẻ', phone: '0911000012' },
]

const BASE = Date.parse('2026-07-01T08:00:00.000Z')
const WEEK = 7 * 86_400_000

/** 12 khách mẫu: mã KH000001…, ngày tạo rải mỗi khách +7 ngày, người tạo = chủ nhà thuốc (u1). */
export const seedCustomers = (): Customer[] =>
  rows.map((r, i) => ({
    code: `KH${String(i + 1).padStart(6, '0')}`,
    phone: '',
    email: '',
    birthday: null,
    gender: null,
    address: '',
    ward: '',
    province: '',
    groupId: null,
    note: '',
    type: 'individual',
    companyName: '',
    taxCode: '',
    idNumber: '',
    isActive: true,
    createdAt: new Date(BASE + i * WEEK).toISOString(),
    createdBy: 'u1',
    ...r,
  }))
