import type { RequestHandler } from 'msw'
import { aiHandlers } from './ai'
import { auditLogHandlers } from './audit-logs'
import { authHandlers } from './auth'
import { branchHandlers } from './branches'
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
import { nationalDrugHandlers } from './national-drugs'
import { priceBookHandlers } from './price-books'
import { purchaseExpenseTypeHandlers } from './purchase-expense-types'
import { storeSettingsHandlers } from './store-settings'
import { reportHandlers } from './reports'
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

export const handlers: RequestHandler[] = [
  ...authHandlers,
  ...branchHandlers,
  ...unitHandlers,
  ...drugCategoryHandlers,
  ...routeHandlers,
  ...locationHandlers,
  ...drugHandlers,
  ...nationalDrugHandlers,
  ...priceBookHandlers,
  ...storeSettingsHandlers,
  ...purchaseExpenseTypeHandlers,
  ...supplierHandlers,
  ...supplierGroupHandlers,
  ...supplierDebtReadHandlers,
  ...supplierPaymentHandlers,
  ...supplierDebtAdjustmentHandlers,
  ...customerGroupHandlers,
  ...customerAddressHandlers,
  ...customerHandlers,
  ...lotHandlers,
  // /stock/expiring khai báo cùng mảng với /stock — khác path, không đè nhau.
  ...stockHandlers,
  ...goodsReceiptHandlers,
  ...purchaseReturnHandlers,
  ...salesOrderHandlers,
  ...stockTransferHandlers,
  ...stockCountHandlers,
  ...internalUseHandlers,
  ...internalUseTypeHandlers,
  ...disposalHandlers,
  ...userHandlers,
  ...roleHandlers,
  ...reportHandlers,
  ...auditLogHandlers,
  ...aiHandlers,
  ...dqgHandlers,
]
