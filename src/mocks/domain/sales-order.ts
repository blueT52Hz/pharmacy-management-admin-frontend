import type { SalesOrder, SalesOrderAllocation } from '@/api/contract'
import { resolveBookPrice, type PriceBookRef } from '@/lib/pricing'
import { store } from '@/mocks/store'
import { customerBranchMismatch } from './customer-branch-scope'
import {
  allocateFefo,
  reserveAllocations,
  type FefoAllocation,
  type ReservedByLot,
} from './fefo'
import { recordMovement } from './stock'

let allocSeq = 9000

/** Tính qtyInBase, đơn giá (theo bảng giá nếu có) và thành tiền cho một dòng bán. */
export function computeSalesLine(
  input: {
    drugId: string
    unitId: string
    qty: number
    /** Giá người bán sửa/giảm trên dòng (popup Đơn giá → Giảm giá → Giá bán). */
    salePrice?: number
  },
  book?: PriceBookRef
): { qtyInBase: number; unitPrice: number; lineAmount: number; listPrice?: number } | { error: string } {
  const convs = store.drugUnitConversions.filter((c) => c.drugId === input.drugId)
  const conv = convs.find((c) => c.unitId === input.unitId)
  if (!conv) return { error: 'Đơn vị không thuộc thuốc này' }
  if (!conv.allowLooseSale) {
    return { error: 'Thuốc này không được bán ở đơn vị đã chọn' }
  }

  const priced = resolveBookPrice(convs, input.drugId, input.unitId, book)
  if (priced === null) return { error: 'Thuốc chưa có giá bán ở đơn vị này' }
  if (priced.price === null) return { error: 'hàng không có trong bảng giá đã chọn' }
  // Sửa giá trên dòng: unitPrice là giá bán thực, listPrice giữ giá bảng để báo cáo thấy phần giảm.
  const overridden = input.salePrice !== undefined && input.salePrice !== priced.price
  const unitPrice = overridden ? (input.salePrice as number) : priced.price

  return {
    qtyInBase: Math.round(input.qty * conv.factor),
    unitPrice,
    lineAmount: input.qty * unitPrice,
    ...(overridden ? { listPrice: priced.price } : {}),
  }
}

/**
 * Hoàn tất hoá đơn: phân bổ FEFO, trừ tồn, ghi allocation, đổi status.
 *
 * Hai vòng như confirmReceipt ở Plan 04: tính và kiểm TOÀN BỘ trước, ghi sau.
 * Nếu gộp một vòng, dòng 3 thiếu tồn mà dòng 1-2 đã trừ thì hoá đơn vẫn draft
 * nhưng kho đã giảm — và lần hoàn tất sau trừ thêm lần nữa.
 */
export function completeOrder(
  orderId: string,
  userId: string
): { ok: true; order: SalesOrder } | { code: string; error: string } {
  const order = store.salesOrders.find((o) => o.id === orderId)
  if (!order) return { code: 'NOT_FOUND', error: 'Không tìm thấy hoá đơn' }

  if (order.status !== 'draft') {
    return {
      code: 'INVALID_STATUS',
      error: `Hoá đơn đang ở trạng thái "${order.status}", chỉ hoàn tất được hoá đơn nháp`,
    }
  }

  // Nháp có thể tạo trước khi bật "Quản lý KH theo chi nhánh" / trước khi KH bị chuyển chi nhánh.
  if (customerBranchMismatch(order.customerId, order.branchId)) {
    return { code: 'CUSTOMER_OTHER_BRANCH', error: 'Khách hàng thuộc chi nhánh khác' }
  }

  const lines = store.salesOrderLines.filter((l) => l.orderId === orderId)
  if (lines.length === 0) {
    return { code: 'EMPTY_ORDER', error: 'Hoá đơn không có dòng nào' }
  }

  // --- Vòng 1: phân bổ và kiểm tra, chưa ghi ---
  // `reserved` giữ lượng các dòng trước đã lấy: cùng một thuốc có thể nằm ở hai
  // dòng (hai đơn vị khác nhau), không tính phần đã giữ thì cả hai đều thấy đủ
  // tồn rồi vòng 2 mới vỡ giữa chừng — đúng cái lỗi hai vòng sinh ra để tránh.
  const reserved: ReservedByLot = new Map()
  const planned: { lineId: string; drugId: string; allocs: FefoAllocation[] }[] = []

  for (const line of lines) {
    const drug = store.drugs.find((d) => d.id === line.drugId)
    if (!drug) {
      return { code: 'DRUG_NOT_FOUND', error: 'Có dòng trỏ tới thuốc không tồn tại' }
    }

    const result = allocateFefo(order.branchId, line.drugId, line.qtyInBase, reserved)
    if (result.shortfall > 0) {
      return {
        code: 'INSUFFICIENT_STOCK',
        error: `${drug.name}: cần ${line.qtyInBase}, chỉ còn ${result.availableQty} (chưa tính lô hết hạn)`,
      }
    }
    reserveAllocations(reserved, result.allocations)
    planned.push({ lineId: line.id, drugId: line.drugId, allocs: result.allocations })
  }

  // --- Vòng 2: ghi thật ---
  for (const p of planned) {
    for (const a of p.allocs) {
      const mv = recordMovement({
        branchId: order.branchId,
        drugId: p.drugId,
        lotId: a.lotId,
        type: 'sale',
        // ÂM: bán là giảm tồn.
        qtyDelta: -a.qtyInBase,
        refType: 'sales_order',
        refId: order.id,
        createdBy: userId,
      })
      if ('error' in mv) {
        return { code: 'MOVEMENT_FAILED', error: mv.error }
      }

      const alloc: SalesOrderAllocation = {
        id: `alloc-${++allocSeq}`,
        lineId: p.lineId,
        lotId: a.lotId,
        qtyInBase: a.qtyInBase,
      }
      store.salesOrderAllocations.push(alloc)
    }
  }

  order.status = 'completed'
  return { ok: true, order }
}

/**
 * Huỷ hoá đơn đã hoàn tất: trả hàng về ĐÚNG các lô đã lấy.
 * Đọc từ allocation, không phân bổ lại — trả vào lô cận hạn nhất là sai sổ.
 */
/**
 * Huỷ hoá đơn NHÁP. Nháp chưa phân bổ lô, chưa trừ tồn nên KHÔNG sinh
 * movement nào — chỉ đổi trạng thái.
 */
export function cancelDraftOrder(
  orderId: string,
  _userId: string
): { ok: true; order: SalesOrder } | { code: string; error: string } {
  const order = store.salesOrders.find((o) => o.id === orderId)
  if (!order) return { code: 'NOT_FOUND', error: 'Không tìm thấy hoá đơn' }
  if (order.status !== 'draft') {
    return { code: 'INVALID_STATUS', error: 'Chỉ huỷ nháp được hoá đơn đang ở trạng thái nháp' }
  }
  order.status = 'voided'
  return { ok: true, order }
}

export function voidOrder(
  orderId: string,
  userId: string
): { ok: true; order: SalesOrder } | { code: string; error: string } {
  const order = store.salesOrders.find((o) => o.id === orderId)
  if (!order) return { code: 'NOT_FOUND', error: 'Không tìm thấy hoá đơn' }

  if (order.status !== 'completed') {
    return {
      code: 'INVALID_STATUS',
      error: 'Chỉ huỷ được hoá đơn đã hoàn tất',
    }
  }

  // --- Vòng 1: gom các khoản trả, chưa ghi ---
  const lines = store.salesOrderLines.filter((l) => l.orderId === orderId)
  const returns: { drugId: string; lotId: string; qtyInBase: number }[] = []
  for (const line of lines) {
    for (const a of store.salesOrderAllocations.filter((x) => x.lineId === line.id)) {
      returns.push({ drugId: line.drugId, lotId: a.lotId, qtyInBase: a.qtyInBase })
    }
  }

  // --- Vòng 2: ghi thật ---
  for (const r of returns) {
    const mv = recordMovement({
      branchId: order.branchId,
      drugId: r.drugId,
      lotId: r.lotId,
      type: 'return',
      // DƯƠNG: trả hàng là tăng tồn, đúng lô đã lấy.
      qtyDelta: r.qtyInBase,
      refType: 'sales_order_void',
      refId: order.id,
      createdBy: userId,
    })
    if ('error' in mv) return { code: 'MOVEMENT_FAILED', error: mv.error }
  }

  order.status = 'voided'
  return { ok: true, order }
}
