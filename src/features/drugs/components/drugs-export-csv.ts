import { DRUG_TYPE_LABELS, type DrugCategory, type DrugListItem, type Unit } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatVnDateTime } from '@/lib/vn-time'
import { CSV_ILLUSTRATIVE_SUFFIX, isBeMissingName } from './be-missing-field'
import { stockLimitsOf } from './branch-stock-format'

/** Chế độ BE: giá trị của trường BE chưa có ghi kèm " (minh hoạ)" để file xuất không bị nhầm là dữ liệu thật. */
const illustrative = (field: string, v: string | number): string | number =>
  isBeMissingName(field) ? `${v}${CSV_ILLUSTRATIVE_SUFFIX}` : v

/**
 * Xuất danh sách hàng ra CSV (Excel mở được nhờ BOM UTF-8) — tương đương "Xuất file" của KiotViet.
 * Cột theo thứ tự file mẫu của KiotViet, bỏ các cột nhà thuốc không dùng.
 */
export function downloadDrugsCsv(
  items: DrugListItem[], categories: DrugCategory[] = [], units: Unit[] = [], seeCost = true,
  /** stock=false (Danh mục hàng hoá): bỏ cột kho (Giá vốn, Tồn kho), tên file riêng. */
  opts: { stock?: boolean } = {}
) {
  const stock = opts.stock ?? true
  // Không có quyền xem giá nhập (K8): bỏ cột Giá vốn thay vì ghi 0.
  const cost = <T,>(v: T): T[] => (seeCost && stock ? [v] : [])
  const inStock = <T,>(v: T): T[] => (stock ? [v] : [])
  // Tồn nhỏ/lớn nhất: dòng BE màn chi nhánh = định mức chi nhánh; Toàn chuỗi (null) → trống; còn lại ngưỡng chung.
  const limitCells = (d: DrugListItem): (string | number)[] => {
    const l = stockLimitsOf(d)
    if (!l) return ['', '']
    return [l.min, d.branchStock ? l.max : illustrative('maxStock', l.max)]
  }
  // Dòng BE: giá vốn null (không còn lô có tồn) → ô trống, không ghi 0. Định mức chi nhánh null (Toàn chuỗi) → trống.
  const avgCostOf = (d: DrugListItem): string | number => (d.branchStock ? (d.branchStock.avgCost ?? '') : illustrative('avgCost', d.avgCost))
  const qtyOf = (d: DrugListItem): string | number => (d.branchStock ? d.qtyOnHand : illustrative('qtyOnHand', d.qtyOnHand))
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? ''
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? ''
  const header = [
    'Loại hàng', 'Nhóm hàng', 'Mã hàng', 'Mã vạch', 'Tên hàng', 'Tên viết tắt', 'Đơn vị tính',
    'Giá bán', ...cost('Giá vốn'), ...inStock('Tồn kho'), 'Tồn nhỏ nhất', 'Tồn lớn nhất', 'Số đăng ký', 'Hoạt chất',
    'Hàm lượng', 'Hãng sản xuất', 'Nước sản xuất', 'Quy cách đóng gói', 'Đang kinh doanh', 'Thời gian tạo',
  ]
  const rows = items.map((d) => [
    illustrative('type', DRUG_TYPE_LABELS[d.type]), catName(d.categoryId), d.code, d.barcode, d.name,
    illustrative('shortName', d.shortName),
    unitName(d.baseUnitId), d.conversions.find((c) => c.unitId === d.baseUnitId)?.sellPrice ?? 0,
    ...cost(avgCostOf(d)), ...inStock(qtyOf(d)), ...limitCells(d), illustrative('registrationNumber', d.registrationNumber), d.genericName,
    d.strength, d.manufacturer, illustrative('countryOfOrigin', d.countryOfOrigin), d.packaging,
    d.status === 'active' ? 1 : 0, formatVnDateTime(d.createdAt, { seconds: true }),
  ])
  downloadCsv(stock ? 'HangHoaChiNhanh' : 'DanhMucHangHoa', header, rows)
}
