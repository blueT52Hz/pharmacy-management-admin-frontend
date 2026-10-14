import type { Supplier } from '@/api/contract'

const base = { note: '', idNumber: '', createdBy: 'u1', isActive: true }

export const seedSuppliers = (): Supplier[] => [
  { ...base, id: 's-01', code: 'NCC0001', name: 'Công ty CP Dược Hậu Giang', companyName: 'Công ty CP Dược Hậu Giang', taxCode: '1800156801', phone: '02923891433', email: 'ncc001@example.com', address: '288 Bis Nguyễn Văn Cừ, Cần Thơ', contactPerson: 'Nguyễn Văn Hậu', groupId: 'sg-1', createdAt: '2026-01-05T02:00:00.000Z' },
  { ...base, id: 's-02', code: 'NCC0002', name: 'Công ty CP Traphaco', companyName: 'Công ty CP Traphaco', taxCode: '0100108656', phone: '02438682780', email: 'ncc002@example.com', address: '75 Yên Ninh, Ba Đình, Hà Nội', contactPerson: 'Trần Thị Trà', groupId: 'sg-1', createdAt: '2026-01-12T02:00:00.000Z' },
  { ...base, id: 's-03', code: 'NCC0003', name: 'Công ty CP Dược phẩm Imexpharm', companyName: 'Công ty CP Dược phẩm Imexpharm', taxCode: '1400384433', phone: '02773853353', email: '', address: '04 Đường 30/4, Cao Lãnh, Đồng Tháp', contactPerson: 'Lê Văn Im', groupId: 'sg-1', createdAt: '2026-02-03T02:00:00.000Z' },
  { ...base, id: 's-04', code: 'NCC0004', name: 'Công ty CP Pymepharco', companyName: 'Công ty CP Pymepharco', taxCode: '4400105294', phone: '02573824228', email: '', address: '166 Nguyễn Huệ, Tuy Hoà, Phú Yên', contactPerson: 'Phạm Thị Pyme', groupId: 'sg-1', createdAt: '2026-02-20T02:00:00.000Z' },
  { ...base, id: 's-05', code: 'NCC0005', name: 'Công ty CP Dược phẩm Domesco', companyName: 'Công ty CP Dược phẩm Domesco', taxCode: '1400112747', phone: '02773852278', email: 'ncc005@example.com', address: '66 Quốc lộ 30, Cao Lãnh, Đồng Tháp', contactPerson: 'Võ Văn Đô', groupId: 'sg-1', createdAt: '2026-03-08T02:00:00.000Z' },
  { ...base, id: 's-06', code: 'NCC0006', name: 'Công ty TNHH Zuellig Pharma Việt Nam', companyName: 'Công ty TNHH Zuellig Pharma Việt Nam', taxCode: '0300741660', phone: '02838256651', email: 'ncc006@example.com', address: '141-143 Hàm Nghi, Quận 1, TP.HCM', contactPerson: 'Đặng Thị Zu', groupId: 'sg-2', createdAt: '2026-04-15T02:00:00.000Z' },
  { ...base, id: 's-07', code: 'NCC0007', name: 'Công ty CP Dược phẩm Hà Tây', companyName: 'Công ty CP Dược phẩm Hà Tây', taxCode: '0500391108', phone: '02433522525', email: '', address: '10A Quang Trung, Hà Đông, Hà Nội', contactPerson: 'Bùi Văn Tây', groupId: 'sg-1', createdAt: '2026-05-02T02:00:00.000Z' },
  { ...base, id: 's-08', code: 'NCC0008', name: 'Công ty CP Dược Nam Hà', companyName: 'Công ty CP Dược Nam Hà', taxCode: '0600185097', phone: '02283649408', email: '', address: '415 Hàn Thuyên, Nam Định', contactPerson: 'Hoàng Thị Hà', groupId: null, createdAt: '2026-06-10T02:00:00.000Z', isActive: false },
]
