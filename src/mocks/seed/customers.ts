import type { Customer } from '@/api/contract'

export const seedCustomers = (): Customer[] => [
  { id: 'k-01', name: 'Nguyễn Thị Lan', phone: '0912345678', address: '12 Nguyễn Trãi, Hà Nội', isActive: true },
  { id: 'k-02', name: 'Trần Văn Minh', phone: '0987654321', address: '45 Lê Lợi, Hà Nội', isActive: true },
  { id: 'k-03', name: 'Lê Thị Hoa', phone: '0901122334', address: '78 Trần Phú, Hà Nội', isActive: true },
  { id: 'k-04', name: 'Phạm Văn Dũng', phone: '0934455667', isActive: true },
  { id: 'k-05', name: 'Hoàng Thị Mai', phone: '0945566778', address: '23 Cầu Giấy, Hà Nội', isActive: true },
  { id: 'k-06', name: 'Vũ Văn Hùng', phone: '0956677889', isActive: true },
  { id: 'k-07', name: 'Đặng Thị Thu', phone: '0967788990', address: '56 Xuân Thuỷ, Hà Nội', isActive: true },
  { id: 'k-08', name: 'Bùi Văn Nam', phone: '0978899001', isActive: true },
  { id: 'k-09', name: 'Ngô Thị Hạnh', phone: '0989900112', address: '90 Quang Trung, Hà Nội', note: 'Khách quen, mua thuốc huyết áp hàng tháng', isActive: true },
  { id: 'k-10', name: 'Dương Văn Tuấn', phone: '0990011223', isActive: true },
  // Hai khách lẻ không số điện thoại — hợp lệ, và phải cùng tồn tại được.
  { id: 'k-11', name: 'Khách lẻ', isActive: true },
  { id: 'k-12', name: 'Khách lẻ', isActive: true },
]
