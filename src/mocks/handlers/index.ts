import { interactionCatalogHandlers, orphanNoteHandlers, supportLinkHandlers } from './interaction-catalog'
import { interactionDrugPairHandlers } from './interaction-drug-pairs'
import { http, HttpResponse, type RequestHandler } from 'msw'
import { hasAccessToken } from '@/api/client'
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
import { dqgSettingsHandlers } from './dqg-settings'
import { aiSettingsHandlers } from './ai-settings'
import { ragCorpusHandlers } from './rag-corpus'
import { leafletUploadLimitsHandler, ocrSettingsHandlers } from './ocr-settings'
import { priceBookHandlers } from './price-books'
import { purchaseExpenseTypeHandlers } from './purchase-expense-types'
import { storeSettingsHandlers } from './store-settings'
import { reportHandlers, reportStockHandlers } from './reports'
import { locationHandlers, routeHandlers } from './routes-and-locations'
import { roleHandlers } from './roles'
import { salesOrderHandlers } from './sales-orders'
import { stockCountHandlers } from './stock-counts'
import { stockHandlers } from './stock'
import { stockBranchProductSearchHandlers } from './stock-branch-product-search'
import { stockLedgerHandlers } from './stock-ledger'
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
  ['product', [leafletUploadLimitsHandler]],
  ['national-drug', nationalDrugHandlers],
  ['price-book', priceBookHandlers],
  ['store-settings', storeSettingsHandlers],
  ['system-setting', [...ocrSettingsHandlers, ...aiSettingsHandlers, ...dqgSettingsHandlers, ...ragCorpusHandlers]],
  ['interaction-catalog', [...interactionCatalogHandlers, ...interactionDrugPairHandlers, ...orphanNoteHandlers, ...supportLinkHandlers]],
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
  // Tìm hàng F3 theo chi nhánh + sổ kho (`/stock/movements*`): `stock` thật thì đi thẳng BE.
  ['stock', [...stockBranchProductSearchHandlers, ...stockLedgerHandlers]],
]

const mockedHandlers: RequestHandler[] = [
  ...handlersByDomain.flatMap(([domain, list]) => (isRealDomain(domain) ? [] : list)),
  // R1 (đợt 5): `/api/stock`, `/stock/expiring`, `/stock/in-transit` LUÔN bật dù `stock` thật — ~12 màn mock
  // (POS, editor xuất huỷ/kiểm kho/chuyển kho, chọn lô phiếu nhập, dashboard) vẫn đọc store mock đã được cầu nối
  // kho nạp từ BE. 3 path này khớp chính xác nên không bắt nhầm route BE `/stock/batches|products|movements|…`.
  // Bỏ khi các màn đó chuyển sang BE (đợt 6/7). Cuối mảng: khác path với handler khác nên thứ tự không ảnh hưởng.
  ...stockHandlers,
]

/**
 * F6: cổng trước mọi handler mock khi chạy trộn với BE. Cầu nối danh mục (`catalog-bridge`) nạp NỀN sau đăng nhập —
 * request khớp một handler mock thì chờ nạp xong (màn hiện khung chờ) thay vì đọc store còn dữ liệu seed giả.
 * Nạp lỗi → 503, không bao giờ trả dữ liệu seed. Request tới BE thật (không khớp handler mock) đi thẳng — cầu nối
 * dùng chính các request đó nên không bị kẹt. Trả `undefined` = MSW chuyển tiếp sang handler kế tiếp.
 */
const bridgeGate = http.all('/api/*', async ({ request }) => {
  if (!isRealDomain('product')) return
  const bridge = await import('@/mocks/bridge/catalog-bridge')
  // `idle` + đã có access token = đang giữa đăng nhập/F5, `fetchSession` chưa kịp gọi cầu nối: cũng phải chờ,
  // nếu không request mock đọc store seed rỗng/giả và màn (vd lưới hàng POS) kẹt dữ liệu cũ tới khi F5.
  const waitsForStart = bridge.catalogBridgeStatus() === 'idle' && hasAccessToken() && bridge.catalogBridgeEnabled()
  if (!waitsForStart && bridge.catalogBridgeStatus() !== 'loading' && bridge.catalogBridgeStatus() !== 'failed') return
  let mocked = false
  for (const h of mockedHandlers) {
    if (await h.test({ request })) {
      mocked = true
      break
    }
  }
  if (!mocked) return
  if (waitsForStart) await bridge.waitCatalogBridgeStart()
  const status = bridge.catalogBridgeStatus()
  if (status !== 'loading' && status !== 'failed') return
  try {
    await bridge.waitCatalogBridge()
  } catch {
    return HttpResponse.json(
      { code: 'CATALOG_BRIDGE_FAILED', message: 'Không tải được dữ liệu từ máy chủ - bấm Thử lại ở đầu trang' },
      { status: 503 }
    )
  }
})

export const handlers: RequestHandler[] = [bridgeGate, ...mockedHandlers]
