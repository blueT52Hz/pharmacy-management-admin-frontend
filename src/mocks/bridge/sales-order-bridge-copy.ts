import type { Lot, PaymentMethod, SalesOrder } from '@/api/contract'
import type { BeOrderDetail } from '@/api/adapters/be-order-adapter'
import { normalizeVnPhone } from '@/api/adapters/be-order-payload'
import { getOrCreateDefaultLot } from '@/mocks/domain/default-lot'
import { findOrCreateLot } from '@/mocks/domain/stock'
import { store } from '@/mocks/store'
import { bridgeMfgDate, isBridgeNoLot, toDateOnly } from './stock-bridge-lot'

type BeBatchRef = { batchNumber: string; expiryDate: string }

/** Lô mock theo (thuốc, số lô BE) — `KHONG-LO` → lô mặc định; lệch hạn với lô mock cùng số → warn, trả null. */
export function resolveBeOrderLot(drugId: string, batch: BeBatchRef): Lot | null {
  if (isBridgeNoLot(batch.batchNumber)) return getOrCreateDefaultLot(drugId)
  const exp = toDateOnly(batch.expiryDate)
  const lot = findOrCreateLot({
    drugId, lotNumber: batch.batchNumber, mfgDate: bridgeMfgDate(null, exp), expDate: exp,
  })
  if ('error' in lot) {
    console.warn(`[stock-bridge] ${lot.error} — bỏ dòng`)
    return null
  }
  return lot
}

/** Hình thức thanh toán BE → FE; chưa thu / lạ → 'cash' (giữ chỗ, như adapter). */
function toFeMethod(method: string | null | undefined): PaymentMethod {
  return method === 'BANK_TRANSFER' ? 'transfer' : 'cash'
}

/** Khách mock khớp SĐT (đã chuẩn hoá) của khách BE; không SĐT/không khớp → undefined. */
function matchMockCustomerId(phone: string | null | undefined): string | undefined {
  const target = phone ? normalizeVnPhone(phone) : null
  if (!target) return undefined
  return store.customers.find((c) => normalizeVnPhone(c.phone) === target)?.id
}

/**
 * Ghi bản sao hoá đơn BE (đã thu) vào store mock: thống kê/lịch sử mua khách, báo cáo mock thấy đơn.
 * Idempotent theo id BE; không đổi tồn (tồn đã trừ ở bước create), không `enqueueStockOut`.
 */
export function copyBeOrderToStore(raw: BeOrderDetail, opts?: { customerId?: string }): void {
  if (store.salesOrders.some((o) => o.id === raw.id)) return
  const branchId = raw.branchId ?? raw.branch?.id
  if (!branchId) {
    console.warn(`[stock-bridge] đơn ${raw.code} thiếu chi nhánh, bỏ bản sao`)
    return
  }
  const order: SalesOrder = {
    id: raw.id,
    code: raw.code,
    branchId,
    customerId: opts?.customerId ?? matchMockCustomerId(raw.customer?.phoneNumber),
    soldAt: raw.completedAt ?? raw.createdAt,
    status: 'completed',
    subtotal: Number(raw.subtotalAmount ?? raw.totalAmount),
    discount: 0,
    total: Number(raw.totalAmount),
    paymentMethod: toFeMethod(raw.payments?.[0]?.method),
    note: raw.note ?? undefined,
    createdBy: raw.staff?.id ?? '',
  }
  store.salesOrders.push(order)

  for (const item of raw.items) {
    // `DrugUnitConversion.id` = productUnit.id BE → tra unitId mock; thiếu thì giữ productUnitId.
    const unitId =
      store.drugUnitConversions.find((c) => c.id === item.productUnitId)?.unitId ?? item.productUnitId
    store.salesOrderLines.push({
      id: item.id,
      orderId: raw.id,
      drugId: item.productId,
      unitId,
      qty: Number(item.quantity),
      qtyInBase: Number(item.baseQuantity),
      unitPrice: Number(item.unitPrice),
      lineAmount: Number(item.totalPrice),
    })
    for (const b of item.batches ?? []) {
      const lot = resolveBeOrderLot(item.productId, b.batch)
      if (!lot) continue
      store.salesOrderAllocations.push({
        id: b.id, lineId: item.id, lotId: lot.id, qtyInBase: Number(b.quantity),
      })
    }
  }
}
