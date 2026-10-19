import type { Lot, StockLevel, StockMovement } from '@/api/contract'
import { DEFAULT_LOT_MFG, DEFAULT_LOT_NUMBER, NO_EXPIRY } from '@/lib/default-lot'

/**
 * Dịch ngày so với hôm nay, trả 'YYYY-MM-DD' theo giờ ĐỊA PHƯƠNG.
 * (Không dùng toISOString: nó đổi sang UTC nên lệch 1 ngày khi chạy ở UTC+7
 * trong khoảng 00:00-07:00, trong khi expiry.ts tính theo giờ địa phương.)
 * Seed phải sống được mãi.
 */
function dateOffset(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

export interface SeedLotSpec {
  drugId: string
  lotNumber: string
  /** Số ngày tới hạn so với hôm nay. Âm = đã hết hạn. */
  expInDays: number
  /** Lô mặc định của hàng không theo lô (số lô/ngày lấy từ lib/default-lot). */
  isDefault?: boolean
  /** Tồn theo chi nhánh (id chi nhánh → số lượng), đơn vị gốc. */
  qty: Partial<Record<string, number>>
}

/**
 * Phủ đủ các trạng thái hạn dùng:
 * - 2 lô đã hết hạn (để thử chặn bán và cảnh báo đỏ)
 * - 3 lô cận hạn < 30 ngày
 * - 3 lô 30-60 ngày, 2 lô 60-90 ngày
 * - còn lại > 90 ngày
 */
const SPECS: SeedLotSpec[] = [
  { drugId: 'd-001', lotNumber: 'PCM2401', expInDays: 420, qty: { b1: 2400, b2: 1200, b3: 800 } },
  { drugId: 'd-001', lotNumber: 'PCM2402', expInDays: 25, qty: { b1: 300 } },
  { drugId: 'd-002', lotNumber: 'EFF2403', expInDays: 300, qty: { b1: 480, b2: 320 } },
  { drugId: 'd-003', lotNumber: 'PND2401', expInDays: 540, qty: { b1: 1000, b2: 600 } },
  { drugId: 'd-004', lotNumber: 'IBU2402', expInDays: 75, qty: { b1: 700 } },
  { drugId: 'd-005', lotNumber: 'AMX2401', expInDays: 180, qty: { b1: 1500, b2: 900, b3: 500 } },
  { drugId: 'd-005', lotNumber: 'AMX2312', expInDays: -20, qty: { b1: 200 } },
  { drugId: 'd-006', lotNumber: 'AUG2402', expInDays: 400, qty: { b1: 280, b2: 140 } },
  { drugId: 'd-007', lotNumber: 'AZI2401', expInDays: 55, qty: { b1: 150 } },
  { drugId: 'd-008', lotNumber: 'CFX2403', expInDays: 240, qty: { b1: 400, b3: 200 } },
  { drugId: 'd-009', lotNumber: 'SME2401', expInDays: 330, qty: { b1: 600, b2: 300 } },
  { drugId: 'd-010', lotNumber: 'ORS2402', expInDays: 500, qty: { b1: 800, b2: 400, b3: 400 } },
  { drugId: 'd-011', lotNumber: 'BER2401', expInDays: 20, qty: { b1: 1000 } },
  { drugId: 'd-012', lotNumber: 'OME2402', expInDays: 290, qty: { b1: 600, b2: 200 } },
  { drugId: 'd-013', lotNumber: 'TPC2401', expInDays: 150, qty: { b1: 500 } },
  { drugId: 'd-014', lotNumber: 'ACE2403', expInDays: 85, qty: { b1: 900 } },
  { drugId: 'd-015', lotNumber: 'AMB2401', expInDays: 200, qty: { b1: 60, b2: 40 } },
  { drugId: 'd-016', lotNumber: 'LOR2402', expInDays: 380, qty: { b1: 800, b3: 300 } },
  { drugId: 'd-017', lotNumber: 'AML2401', expInDays: 45, qty: { b1: 600 } },
  { drugId: 'd-018', lotNumber: 'LOS2403', expInDays: 310, qty: { b1: 400, b2: 200 } },
  { drugId: 'd-019', lotNumber: 'ATO2401', expInDays: 260, qty: { b1: 300 } },
  { drugId: 'd-020', lotNumber: 'VTC2402', expInDays: 600, qty: { b1: 2000, b2: 1000 } },
  { drugId: 'd-021', lotNumber: 'V3B2401', expInDays: 350, qty: { b1: 1000 } },
  { drugId: 'd-022', lotNumber: 'CAL2402', expInDays: -5, qty: { b1: 150 } },
  { drugId: 'd-023', lotNumber: 'KET2401', expInDays: 220, qty: { b1: 40, b2: 25 } },
  { drugId: 'd-024', lotNumber: 'NAC2403', expInDays: 190, qty: { b1: 80, b3: 50 } },
  // Hàng hóa thường (seed/goods.ts). g-001..g-004 không theo lô → lô mặc định.
  { drugId: 'g-001', lotNumber: '', expInDays: 0, isDefault: true, qty: { b1: 500, b2: 300 } },
  { drugId: 'g-002', lotNumber: '', expInDays: 0, isDefault: true, qty: { b1: 20 } },
  { drugId: 'g-003', lotNumber: '', expInDays: 0, isDefault: true, qty: { b1: 60 } },
  { drugId: 'g-004', lotNumber: '', expInDays: 0, isDefault: true, qty: { b1: 1000, b3: 200 } },
  { drugId: 'g-005', lotNumber: 'BMC2405', expInDays: 365, qty: { b1: 300 } },
  { drugId: 'g-006', lotNumber: 'ENS2406', expInDays: 50, qty: { b1: 24, b2: 12 } },
]

export function seedStock() {
  return buildStock(SPECS)
}

/**
 * Lô + tồn + movement mở kho từ danh sách spec. Cầu nối danh mục BE (mocks/bridge) dùng lại để sinh
 * tồn minh hoạ cho thuốc thật; `idPrefix` tránh trùng id lô giữa các lần sinh.
 */
export function buildStock(specs: SeedLotSpec[], idPrefix = 'seed'): {
  lots: Lot[]
  stockLevels: StockLevel[]
  stockMovements: StockMovement[]
} {
  const lots: Lot[] = []
  const stockLevels: StockLevel[] = []
  const stockMovements: StockMovement[] = []

  let lotSeq = 0
  let mvSeq = 0

  for (const spec of specs) {
    const id = `lot-${idPrefix}-${++lotSeq}`
    lots.push({
      id,
      drugId: spec.drugId,
      lotNumber: spec.isDefault ? DEFAULT_LOT_NUMBER : spec.lotNumber,
      // Giả định sản xuất 2 năm trước hạn dùng.
      mfgDate: spec.isDefault ? DEFAULT_LOT_MFG : dateOffset(spec.expInDays - 730),
      expDate: spec.isDefault ? NO_EXPIRY : dateOffset(spec.expInDays),
      isDefault: !!spec.isDefault,
    })

    for (const [branchId, qty] of Object.entries(spec.qty)) {
      if (!qty) continue
      stockLevels.push({ branchId, lotId: id, drugId: spec.drugId, qtyOnHand: qty })
      // Mỗi tồn ban đầu phải có movement tương ứng, nếu không sổ và bảng
      // tổng hợp lệch nhau ngay từ lúc seed.
      stockMovements.push({
        id: `mv-${idPrefix}-${++mvSeq}`,
        branchId,
        drugId: spec.drugId,
        lotId: id,
        // Lô mặc định là tồn đầu kỳ, lô thường là hàng đã nhập.
        type: spec.isDefault ? 'opening' : 'receipt',
        qtyDelta: qty,
        refType: spec.isDefault ? 'opening' : 'seed',
        refId: spec.isDefault ? 'opening' : 'seed',
        occurredAt: dateOffset(-60) + 'T00:00:00.000Z',
        createdBy: 'u2',
      })
    }
  }

  return { lots, stockLevels, stockMovements }
}
