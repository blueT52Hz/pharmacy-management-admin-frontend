import type { RequestHandler } from 'msw'
import { isRealDomain, type MockDomain } from '@/api/real-domains'
import { aiHandlers } from './ai'
import { auditLogHandlers } from './audit-logs'
import { authHandlers } from './auth'
import { verifyPasswordHandlers } from './auth-verify-password'
import { branchHandlers } from './branches'
import { branchProductHandlers } from './branch-products'
import { customerAddressHandlers } from './customer-addresses'
import { customerGroupHandlers } from './customer-groups'
import { customerHandlers } from './customers'
import { drugCategoryHandlers } from './drug-categories'
import { dqgHandlers } from './dqg'
import { drugHandlers } from './drugs'
import { goodsReceiptHandlers } from './goods-receipts'
import { internalUseTypeHandlers } from './internal-use-types'
import { internalUseHandlers } from './internal-uses'
import { disposalHandlers } from './disposals'
import { purchaseReturnHandlers } from './purchase-returns'
import { lotHandlers } from './lots'
import { manufacturerHandlers } from './manufacturers'
import { nationalDrugHandlers } from './national-drugs'
import { priceBookHandlers } from './price-books'
import { purchaseExpenseTypeHandlers } from './purchase-expense-types'
import { storeSettingsHandlers } from './store-settings'
import { inventoryReportHandlers, reportHandlers, reportStockHandlers } from './reports'
import { locationHandlers, routeHandlers } from './routes-and-locations'
import { roleHandlers } from './roles'
import { salesOrderHandlers } from './sales-orders'
import { stockCountHandlers } from './stock-counts'
import { stockHandlers } from './stock'
import { stockTransferHandlers } from './stock-transfers'
import { supplierDebtAdjustmentHandlers } from './supplier-debt-adjustments'
import { supplierDebtReadHandlers } from './supplier-debt-read'
import { supplierGroupHandlers } from './supplier-groups'
import { supplierPaymentHandlers } from './supplier-payments'
import { supplierHandlers } from './suppliers'
import { unitHandlers } from './units'
import { userHandlers } from './users'

/**
 * Handler nhóm theo domain. Thứ tự giữ như cũ — MSW khớp handler đầu tiên.
 * Domain có trong `VITE_REAL_DOMAINS` bị bỏ qua để request đi tới BE thật.
 */
const handlersByDomain: [MockDomain, RequestHandler[]][] = [
  ['auth', authHandlers],
  ['interactions', verifyPasswordHandlers],
  ['branch', branchHandlers],
  ['branch-product', branchProductHandlers],
  ['unit', unitHandlers],
  ['drug-category', drugCategoryHandlers],
  ['manufacturer', manufacturerHandlers],
  ['route-location', [...routeHandlers, ...locationHandlers]],
  ['drug', drugHandlers],
  ['national-drug', nationalDrugHandlers],
  ['price-book', priceBookHandlers],
  ['store-settings', storeSettingsHandlers],
  ['purchase-expense-type', purchaseExpenseTypeHandlers],
  ['supplier', [...supplierHandlers, ...supplierGroupHandlers]],
  [
    'supplier-debt',
    [...supplierDebtReadHandlers, ...supplierPaymentHandlers, ...supplierDebtAdjustmentHandlers],
  ],
  ['customer', [...customerGroupHandlers, ...customerAddressHandlers, ...customerHandlers]],
  ['lot', lotHandlers],
  ['goods-receipt', goodsReceiptHandlers],
  ['purchase-return', purchaseReturnHandlers],
  ['sales-order', salesOrderHandlers],
  ['stock-transfer', stockTransferHandlers],
  ['stock-count', stockCountHandlers],
  ['internal-use', [...internalUseHandlers, ...internalUseTypeHandlers]],
  ['disposal', disposalHandlers],
  ['user', userHandlers],
  ['role', roleHandlers],
  ['report', reportHandlers],
  ['report-stock', reportStockHandlers],
  ['audit-log', auditLogHandlers],
  ['ai', aiHandlers],
  ['dqg', dqgHandlers],
]

export const handlers: RequestHandler[] = [
  ...handlersByDomain.flatMap(([domain, list]) => (isRealDomain(domain) ? [] : list)),
  // R1 (đợt 5): `/api/stock`, `/stock/expiring`, `/stock/in-transit` LUÔN bật dù `stock` thật — ~12 màn mock
  // (POS, editor xuất huỷ/kiểm kho/chuyển kho, chọn lô phiếu nhập, dashboard) vẫn đọc store mock đã được cầu nối
  // kho nạp từ BE. 3 path này khớp chính xác nên không bắt nhầm route BE `/stock/batches|products|movements|…`.
  // Bỏ khi các màn đó chuyển sang BE (đợt 6/7). Cuối mảng: khác path với handler khác nên thứ tự không ảnh hưởng.
  ...stockHandlers,
  // Tab Tồn kho của Báo cáo: BE chưa có `/reports/inventory` nên luôn mock (domain `report` thật chỉ phủ doanh thu).
  ...inventoryReportHandlers,
]
