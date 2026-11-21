import { DRUG_TYPE_LABELS, type DrugCategory, type DrugListItem, type Unit } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { CSV_ILLUSTRATIVE_SUFFIX, isBeMissingName } from './be-missing-field'

/** Chế độ BE: giá trị của trường BE chưa có ghi kèm " (minh hoạ)" để file xuất không bị nhầm là dữ liệu thật. */
const illustrative = (field: string, v: string | number): string | number =>
  isBeMissingName(field) ? `${v}${CSV_ILLUSTRATIVE_SUFFIX}` : v

/**
 * Xuất danh sách hàng ra CSV (Excel mở được nhờ BOM UTF-8) — tương đương "Xuất file" của KiotViet.
 * Cột theo thứ tự file mẫu của KiotViet, bỏ các cột nhà thuốc không dùng.
 */
export function downloadDrugsCsv(items: DrugListItem[], categories: DrugCategory[] = [], units: Unit[] = [], seeCost = true) {
  // Không có quyền xem giá nhập (K8): bỏ cột Giá vốn thay vì ghi 0.
  const cost = <T,>(v: T): T[] => (seeCost ? [v] : [])
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? ''
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? ''
  const header = [
    'Loại hàng', 'Nhóm hàng', 'Mã hàng', 'Mã vạch', 'Tên hàng', 'Tên viết tắt', 'Đơn vị tính',
    'Giá bán', ...cost('Giá vốn'), 'Tồn kho', 'Tồn nhỏ nhất', 'Tồn lớn nhất', 'Số đăng ký', 'Hoạt chất',
    'Hàm lượng', 'Hãng sản xuất', 'Nước sản xuất', 'Quy cách đóng gói', 'Đang kinh doanh', 'Thời gian tạo',
  ]
  const rows = items.map((d) => [
    illustrative('type', DRUG_TYPE_LABELS[d.type]), catName(d.categoryId), d.code, d.barcode, d.name,
    illustrative('shortName', d.shortName),
    unitName(d.baseUnitId), d.conversions.find((c) => c.unitId === d.baseUnitId)?.sellPrice ?? 0,
    ...cost(illustrative('avgCost', d.avgCost)), illustrative('qtyOnHand', d.qtyOnHand), d.minStock,
    illustrative('maxStock', d.maxStock), illustrative('registrationNumber', d.registrationNumber), d.genericName,
    d.strength, d.manufacturer, illustrative('countryOfOrigin', d.countryOfOrigin), d.packaging,
    d.status === 'active' ? 1 : 0, new Date(d.createdAt).toLocaleString('vi-VN'),
  ])
  downloadCsv('DanhSachSanPham', header, rows)
}
