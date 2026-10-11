import type { Supplier } from '@/api/contract'

export const seedSuppliers = (): Supplier[] => [
  { id: 's-01', code: 'NCC001', name: 'Công ty CP Dược Hậu Giang', taxCode: '1800156801', phone: '02923891433', address: '288 Bis Nguyễn Văn Cừ, Cần Thơ', contactPerson: 'Nguyễn Văn Hậu', isActive: true },
  { id: 's-02', code: 'NCC002', name: 'Công ty CP Traphaco', taxCode: '0100108656', phone: '02438682780', address: '75 Yên Ninh, Ba Đình, Hà Nội', contactPerson: 'Trần Thị Trà', isActive: true },
  { id: 's-03', code: 'NCC003', name: 'Công ty CP Dược phẩm Imexpharm', taxCode: '1400384433', phone: '02773853353', address: '04 Đường 30/4, Cao Lãnh, Đồng Tháp', contactPerson: 'Lê Văn Im', isActive: true },
  { id: 's-04', code: 'NCC004', name: 'Công ty CP Pymepharco', taxCode: '4400105294', phone: '02573824228', address: '166 Nguyễn Huệ, Tuy Hoà, Phú Yên', contactPerson: 'Phạm Thị Pyme', isActive: true },
  { id: 's-05', code: 'NCC005', name: 'Công ty CP Dược phẩm Domesco', taxCode: '1400112747', phone: '02773852278', address: '66 Quốc lộ 30, Cao Lãnh, Đồng Tháp', contactPerson: 'Võ Văn Đô', isActive: true },
  { id: 's-06', code: 'NCC006', name: 'Công ty TNHH Zuellig Pharma Việt Nam', taxCode: '0300741660', phone: '02838256651', address: '141-143 Hàm Nghi, Quận 1, TP.HCM', contactPerson: 'Đặng Thị Zu', isActive: true },
  { id: 's-07', code: 'NCC007', name: 'Công ty CP Dược phẩm Hà Tây', taxCode: '0500391108', phone: '02433522525', address: '10A Quang Trung, Hà Đông, Hà Nội', contactPerson: 'Bùi Văn Tây', isActive: true },
  { id: 's-08', code: 'NCC008', name: 'Công ty CP Dược Nam Hà', taxCode: '0600185097', phone: '02283649408', address: '415 Hàn Thuyên, Nam Định', contactPerson: 'Hoàng Thị Hà', isActive: false },
]
