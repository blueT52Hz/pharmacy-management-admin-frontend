import type { CustomerAddress } from '@/api/contract'

export const seedCustomerAddresses = (): CustomerAddress[] => [
  {
    id: 'ka-1', customerId: 'k-01', label: 'Nhà', receiverName: 'Nguyễn Thị Lan', phone: '0912345678',
    address: '12 Nguyễn Trãi', province: 'Hà Nội', ward: 'Phường Thanh Xuân', createdAt: '2026-07-02T08:00:00.000Z',
  },
  {
    id: 'ka-2', customerId: 'k-01', label: 'Cơ quan', receiverName: 'Nguyễn Thị Lan', phone: '0912345678',
    address: '1 Đại Cồ Việt', province: 'Hà Nội', ward: 'Phường Bạch Mai', createdAt: '2026-07-10T08:00:00.000Z',
  },
  {
    id: 'ka-3', customerId: 'k-07', label: 'Phòng khám', receiverName: 'Đặng Thị Thu', phone: '0967788990',
    address: '56 Xuân Thủy', province: 'Hà Nội', ward: 'Phường Cầu Giấy', createdAt: '2026-08-15T08:00:00.000Z',
  },
  {
    id: 'ka-4', customerId: 'k-09', label: 'Con gái', receiverName: 'Ngô Thu Trang', phone: '0911222333',
    address: '10 Lê Lợi', province: 'Hải Phòng', ward: 'Phường Hồng Bàng', createdAt: '2026-08-30T08:00:00.000Z',
  },
]
