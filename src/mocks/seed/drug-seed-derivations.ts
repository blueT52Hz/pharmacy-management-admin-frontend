import type { DosageForm } from '@/api/contract'

/** Một mức quy đổi tối thiểu để suy quy cách đóng gói. */
interface ConversionLike {
  unitId: string
  factor: number
}

/** Đường dùng (id trong store.routes) suy từ dạng bào chế — đủ cho dữ liệu mẫu. */
export const ROUTE_BY_FORM: Record<DosageForm, string> = {
  'vien-nen': 'r-uong', 'vien-nang': 'r-uong', 'vien-sui': 'r-uong', siro: 'r-uong',
  'bot-pha': 'r-uong', 'thuoc-tiem': 'r-tiem-tinh-mach', 'kem-boi': 'r-boi-ngoai-da',
  'thuoc-nho-mat': 'r-nho-mat', 'thuoc-dat': 'r-dat-hau-mon', xit: 'r-xit-mui-hong',
  'thuoc-mo': 'r-boi-ngoai-da', khac: 'r-uong',
}

const UNIT_NAME: Record<string, string> = {
  'u-vien': 'viên', 'u-vi': 'vỉ', 'u-hop': 'hộp', 'u-chai': 'chai',
  'u-lo': 'lọ', 'u-tuyp': 'tuýp', 'u-ong': 'ống', 'u-goi': 'gói',
}

/** "Hộp 100 viên" từ đơn vị lớn nhất; chỉ 1 đơn vị → "Lọ" viết hoa chữ đầu. */
export function packagingOf(convs: ConversionLike[], baseUnitId: string): string {
  const top = [...convs].sort((a, b) => b.factor - a.factor)[0]
  const base = UNIT_NAME[baseUnitId] ?? ''
  const topName = UNIT_NAME[top.unitId] ?? ''
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  return top.factor === 1 ? cap(topName) : `${cap(topName)} ${top.factor} ${base}`
}
