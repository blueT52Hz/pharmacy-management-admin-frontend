import type { AdministrationRoute } from '@/api/contract'

/** 14 đường dùng: 13 của KiotViet + 1 bổ sung (Bôi ngoài da, cho kem bôi) — id giữ slug enum cũ của Spec A làm hậu tố để seed map 1-1. */
const ROUTE_SEED: [slug: string, name: string][] = [
  ['dat-am-dao', 'Đặt âm đạo'],
  ['dat-hau-mon', 'Đặt hậu môn'],
  ['nho-mat', 'Nhỏ mắt'],
  ['nho-mui', 'Nhỏ mũi'],
  ['nho-tai', 'Nhỏ tai'],
  ['tiem-bap', 'Tiêm bắp'],
  ['tiem-duoi-da', 'Tiêm dưới da'],
  ['tiem-tinh-mach', 'Tiêm tĩnh mạch'],
  ['tra-mat', 'Tra mắt'],
  ['truyen', 'Truyền'],
  ['uong', 'Uống'],
  ['xit-mui-hong', 'Xịt mũi họng'],
  ['xong-hit', 'Xông hít'],
  ['boi-ngoai-da', 'Bôi ngoài da'],
]

export const seedRoutes = (): AdministrationRoute[] =>
  ROUTE_SEED.map(([slug, name]) => ({ id: `r-${slug}`, name }))
