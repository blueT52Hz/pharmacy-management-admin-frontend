import { DRUG_TYPE_LABELS, type DrugCategory, type DrugListItem, type Unit } from '@/api/contract'

/** Ô CSV: bọc ngoặc kép, nhân đôi ngoặc kép bên trong (RFC 4180). */
const cell = (v: string | number | undefined) => `"${String(v ?? '').replaceAll('"', '""')}"`

/**
 * Xuất danh sách hàng ra CSV (Excel mở được nhờ BOM UTF-8) — tương đương "Xuất file" của KiotViet.
 * Cột theo thứ tự file mẫu của KiotViet, bỏ các cột nhà thuốc không dùng.
 */
export function downloadDrugsCsv(items: DrugListItem[], categories: DrugCategory[] = [], units: Unit[] = []) {
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? ''
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? ''
  const header = [
    'Loại hàng', 'Nhóm hàng', 'Mã hàng', 'Mã vạch', 'Tên hàng', 'Tên viết tắt', 'Đơn vị tính',
    'Giá bán', 'Giá vốn', 'Tồn kho', 'Tồn nhỏ nhất', 'Tồn lớn nhất', 'Số đăng ký', 'Hoạt chất',
    'Hàm lượng', 'Hãng sản xuất', 'Nước sản xuất', 'Quy cách đóng gói', 'Đang kinh doanh', 'Thời gian tạo',
  ]
  const rows = items.map((d) => [
    DRUG_TYPE_LABELS[d.type], catName(d.categoryId), d.code, d.barcode, d.name, d.shortName,
    unitName(d.baseUnitId), d.conversions.find((c) => c.unitId === d.baseUnitId)?.sellPrice ?? 0,
    d.avgCost, d.qtyOnHand, d.minStock, d.maxStock, d.registrationNumber, d.genericName, d.strength,
    d.manufacturer, d.countryOfOrigin, d.packaging, d.status === 'active' ? 1 : 0,
    new Date(d.createdAt).toLocaleString('vi-VN'),
  ])
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  a.href = url
  a.download = `DanhSachSanPham_${stamp}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
