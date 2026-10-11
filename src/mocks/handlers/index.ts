import type { RequestHandler } from 'msw'
import { aiHandlers } from './ai'
import { auditLogHandlers } from './audit-logs'
import { authHandlers } from './auth'
import { branchHandlers } from './branches'
import { customerHandlers } from './customers'
import { drugCategoryHandlers } from './drug-categories'
import { dqgHandlers } from './dqg'
import { drugHandlers } from './drugs'
import { goodsReceiptHandlers } from './goods-receipts'
import { lotHandlers } from './lots'
import { reportHandlers } from './reports'
import { roleHandlers } from './roles'
import { salesOrderHandlers } from './sales-orders'
import { stockCountHandlers } from './stock-counts'
import { stockHandlers } from './stock'
import { stockTransferHandlers } from './stock-transfers'
import { supplierHandlers } from './suppliers'
import { unitHandlers } from './units'
import { userHandlers } from './users'

export const handlers: RequestHandler[] = [
  ...authHandlers,
  ...branchHandlers,
  ...unitHandlers,
  ...drugCategoryHandlers,
  ...drugHandlers,
  ...supplierHandlers,
  ...customerHandlers,
  ...lotHandlers,
  // /stock/expiring khai báo cùng mảng với /stock — khác path, không đè nhau.
  ...stockHandlers,
  ...goodsReceiptHandlers,
  ...salesOrderHandlers,
  ...stockTransferHandlers,
  ...stockCountHandlers,
  ...userHandlers,
  ...roleHandlers,
  ...reportHandlers,
  ...auditLogHandlers,
  ...aiHandlers,
  ...dqgHandlers,
]
