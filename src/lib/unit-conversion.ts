import type { DrugUnitConversion, Unit } from '@/api/contract'

/** Một mức sau khi tách, ví dụ { unitId: 'u-hop', unitName: 'Hộp', qty: 2 }. */
export interface UnitBreakdown {
  unitId: string
  unitName: string
  qty: number
}

/** Đổi số lượng ở một đơn vị bất kỳ về đơn vị gốc. */
export function toBaseQty(qty: number, factor: number): number {
  return qty * factor
}

/**
 * Tách số lượng (đơn vị gốc) thành các mức đơn vị, lớn trước nhỏ sau.
 * 235 viên với Hộp=100, Vỉ=10, Viên=1 → 2 hộp, 3 vỉ, 5 viên.
 * Chỉ trả về các mức có qty > 0.
 */
export function splitToUnits(
  baseQty: number,
  conversions: DrugUnitConversion[],
  units: Unit[]
): UnitBreakdown[] {
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? '?'
  const sorted = [...conversions].sort((a, b) => b.factor - a.factor)

  let remaining = baseQty
  const out: UnitBreakdown[] = []

  for (const c of sorted) {
    const qty = Math.floor(remaining / c.factor)
    if (qty > 0) {
      out.push({ unitId: c.unitId, unitName: unitName(c.unitId), qty })
      remaining -= qty * c.factor
    }
  }
  return out
}

/**
 * Chuỗi hiển thị cho người dùng: "2 hộp 3 vỉ 5 viên".
 * baseQty = 0 trả về "0 <tên đơn vị gốc>" thay vì chuỗi rỗng.
 */
export function formatQuantity(
  baseQty: number,
  conversions: DrugUnitConversion[],
  units: Unit[],
  baseUnitId: string
): string {
  const parts = splitToUnits(baseQty, conversions, units)
  if (parts.length === 0) {
    const base = units.find((u) => u.id === baseUnitId)?.name ?? ''
    return `0 ${base.toLowerCase()}`.trim()
  }
  return parts.map((p) => `${p.qty} ${p.unitName.toLowerCase()}`).join(' ')
}

/**
 * Kiểm tra bộ quy đổi có hợp lệ không. Trả về danh sách lỗi tiếng Việt,
 * mảng rỗng nghĩa là hợp lệ. Dùng cho cả form (hiện lỗi) và handler (trả 400).
 */
export function validateConversions(
  baseUnitId: string,
  conversions: Pick<DrugUnitConversion, 'unitId' | 'factor' | 'allowLooseSale'>[]
): string[] {
  const errors: string[] = []

  if (conversions.length === 0) {
    errors.push('Phải có ít nhất một đơn vị')
    return errors
  }

  const base = conversions.filter((c) => c.unitId === baseUnitId)
  if (base.length === 0) {
    errors.push('Thiếu dòng đơn vị gốc trong bảng quy đổi')
  } else if (base.length > 1) {
    errors.push('Đơn vị gốc bị khai báo nhiều lần')
  } else if (base[0].factor !== 1) {
    errors.push('Đơn vị gốc phải có hệ số quy đổi bằng 1')
  }

  const unitIds = conversions.map((c) => c.unitId)
  if (new Set(unitIds).size !== unitIds.length) {
    errors.push('Một đơn vị chỉ được khai báo một lần')
  }

  const factors = conversions.map((c) => c.factor)
  if (new Set(factors).size !== factors.length) {
    errors.push('Hai đơn vị không được có cùng hệ số quy đổi')
  }

  if (!conversions.some((c) => c.allowLooseSale)) {
    errors.push('Phải cho phép bán ở ít nhất một đơn vị')
  }

  return errors
}
