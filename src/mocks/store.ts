import type {
  AdministrationRoute, AuditLog, Customer, CustomerAddress, CustomerGroup, DqgNationalDrug, DqgNationalUnit, Drug,
  DrugCost, DrugUnitConversion, PriceBook, PriceBookItem,
  GoodsReceipt, GoodsReceiptLine, Lot, StockLevel, StockMovement,
  SalesOrder, SalesOrderAllocation, SalesOrderLine,
  StockCount, StockCountLine, StockTransfer, StockTransferLine,
  InternalUse, InternalUseLine, InternalUseType,
  Disposal, DisposalLine, PurchaseReturn, PurchaseReturnLine,
  PurchaseExpenseType, ShelfLocation, StoreSettings, Supplier, SupplierDebtAdjustment, SupplierGroup, SupplierPayment,
} from '@/api/contract'
import { NO_REQUIRED_CUSTOMER_FIELDS } from '@/api/contract/customer-required-fields'
import type {
  DqgChainAccountRecord,
  DqgConnectionRecord,
  DqgTransactionRecord,
} from './domain/dqg-types'
import { seedBranches, type StoredBranch } from './seed/branches'
import { seedDqgConnections } from './seed/dqg-connections'
import { seedCustomerAddresses } from './seed/customer-addresses'
import { seedCustomerGroups } from './seed/customer-groups'
import { seedCustomers } from './seed/customers'
import { seedDrugCategories, type StoredDrugCategory } from './seed/drug-categories'
import {
  linkSeedDrugsToNational, seedDqgNationalDrugs, seedDqgNationalUnits,
} from './seed/dqg-master-data'
import { seedLocations } from './seed/locations'
import { seedManufacturers, type StoredManufacturer } from './seed/manufacturers'
import { seedRoutes } from './seed/routes'
import { seedDrugCosts } from './seed/drug-costs'
import { seedDrugs } from './seed/drugs'
import { seedGoods } from './seed/goods'
import { seedInternalUseTypes } from './seed/internal-use-types'
import { seedPriceBooks } from './seed/price-books'
import { seedRoles, type StoredRole } from './seed/roles'
import { seedInteractionPairs, type InteractionPair } from './seed/drug-interactions'
import { seedStock } from './seed/stock'
import { seedSupplierGroups } from './seed/supplier-groups'
import { seedSuppliers } from './seed/suppliers'
import { seedUnits, type StoredUnit } from './seed/units'
import { seedUsers, type StoredUser } from './seed/users'

/** Ngưỡng tồn riêng của chi nhánh (BE `/branch-product`); xoá mềm như BE. */
export type StoredBranchProduct = {
  id: string
  branchId: string
  productId: string
  minStockLevel: number
  deletedAt?: string
}

/**
 * State giả lập, sống trong RAM. Reload trang = seed lại sạch.
 * Các plan sau sẽ bổ sung orders... vào đây.
 *
 * stockLevels CHỈ được sửa qua recordMovement() (mocks/domain/stock.ts).
 */
export interface MockStore {
  branches: StoredBranch[]
  users: StoredUser[]
  roles: StoredRole[]
  /** Mật khẩu của user tạo từ UI (userId → password). User seed dùng DEMO_PASSWORD. */
  passwords: Record<string, string>
  units: StoredUnit[]
  /** Ngưỡng tồn tối thiểu riêng theo (chi nhánh, thuốc) — không dùng cho cảnh báo "dưới định mức" mock (R16). */
  branchProducts: StoredBranchProduct[]
  drugCategories: StoredDrugCategory[]
  /** Danh mục Đường dùng (tự thêm được). Drug.routeId trỏ vào đây. */
  routes: AdministrationRoute[]
  /** Danh mục Vị trí toàn chuỗi. Drug.locationIds trỏ vào đây. */
  locations: ShelfLocation[]
  drugs: Drug[]
  /** Danh mục Nhà sản xuất (BE `/manufacturer`). Drug.manufacturer vẫn là chuỗi tên. */
  manufacturers: StoredManufacturer[]
  drugUnitConversions: DrugUnitConversion[]
  /** Giá vốn bình quân theo (chi nhánh, hàng). Chỉ sửa qua applyPurchaseCost(). */
  drugCosts: DrugCost[]
  /** Bảng giá riêng (không có itemCount — tính lúc trả API). Bảng giá chung = conversions[].sellPrice. */
  priceBooks: Omit<PriceBook, 'itemCount'>[]
  priceBookItems: PriceBookItem[]
  suppliers: Supplier[]
  /** Nhóm nhà cung cấp. Supplier.groupId trỏ vào đây. */
  supplierGroups: SupplierGroup[]
  /** Công nợ NCC: phiếu thanh toán (TTPN) và điều chỉnh nợ (DCN). Nợ luôn tính lại từ đây. */
  supplierPayments: SupplierPayment[]
  supplierDebtAdjustments: SupplierDebtAdjustment[]
  customers: Customer[]
  /** Nhóm khách hàng. Customer.groupId trỏ vào đây. */
  customerGroups: CustomerGroup[]
  /** Địa chỉ nhận hàng của khách — lọc "Khu vực giao hàng" dựa vào đây. */
  customerAddresses: CustomerAddress[]
  lots: Lot[]
  stockLevels: StockLevel[]
  stockMovements: StockMovement[]
  goodsReceipts: GoodsReceipt[]
  goodsReceiptLines: GoodsReceiptLine[]
  /**
   * Hàng từng nhập từ NCC nào, lấy từ lô BE (cầu nối kho) khi phiếu nhập chạy BE thật — lúc đó
   * `goodsReceipts` mock rỗng. Lọc "Nhà cung cấp" ở /products gộp nguồn này với phiếu mock.
   */
  drugSupplierLinks: { drugId: string; supplierId: string }[]
  /** Danh mục Loại chi phí nhập hàng (CHK…), dùng chung toàn nhà thuốc. */
  purchaseExpenseTypes: PurchaseExpenseType[]
  salesOrders: SalesOrder[]
  salesOrderLines: SalesOrderLine[]
  salesOrderAllocations: SalesOrderAllocation[]
  stockTransfers: StockTransfer[]
  stockTransferLines: StockTransferLine[]
  stockCounts: StockCount[]
  stockCountLines: StockCountLine[]
  internalUses: InternalUse[]
  internalUseLines: InternalUseLine[]
  /** Danh mục Loại xuất (dùng chung toàn nhà thuốc). */
  internalUseTypes: InternalUseType[]
  disposals: Disposal[]
  disposalLines: DisposalLine[]
  purchaseReturns: PurchaseReturn[]
  purchaseReturnLines: PurchaseReturnLine[]
  auditLogs: AuditLog[]
  /** Bảng tra cứu cặp hoạt chất — nguồn quyết định cảnh báo tương tác. */
  interactionPairs: InteractionPair[]
  /** Danh mục thuốc/đơn vị quốc gia mô phỏng (liên thông CSDL Dược Quốc gia). */
  dqgNationalDrugs: DqgNationalDrug[]
  dqgNationalUnits: DqgNationalUnit[]
  /** Hàng đợi liên thông: mỗi chứng từ xác nhận sinh một bản ghi `not_sent`. */
  dqgTransactions: DqgTransactionRecord[]
  /** Lần đồng bộ danh mục quốc gia gần nhất. */
  dqgMasterDataSyncedAt: string | undefined
  /** Kết nối CSDL Dược theo chi nhánh. Credential chỉ sống ở "backend". */
  dqgConnections: DqgConnectionRecord[]
  /** Tài khoản cơ sở chính cho các chi nhánh kiểu chuỗi. */
  dqgChainAccount: DqgChainAccountRecord | undefined
  /** username → mốc đăng nhập DQG sai (ms), để mô phỏng 429. */
  dqgLoginFailures: Record<string, number[]>
  /** Thiết lập cửa hàng (KiotViet Thiết lập → Hàng hóa). */
  settings: StoreSettings
}

/** Thiết lập cửa hàng mặc định — bản mới mỗi lần để reset không dùng chung object. */
const defaultStoreSettings = (): StoreSettings => ({
  trackLotsEnabled: true,
  purchaseExpenseEnabled: false,
  customerByBranch: false,
  customerRequiredFields: { ...NO_REQUIRED_CUSTOMER_FIELDS },
})

export const store: MockStore = {
  branches: [], users: [], roles: [], passwords: {}, units: [], branchProducts: [],
  drugCategories: [], routes: [], locations: [], drugs: [], manufacturers: [], drugUnitConversions: [], drugCosts: [],
  priceBooks: [], priceBookItems: [],
  suppliers: [], supplierGroups: [], supplierPayments: [], supplierDebtAdjustments: [], customers: [],
  customerGroups: [], customerAddresses: [],
  lots: [], stockLevels: [], stockMovements: [],
  goodsReceipts: [], goodsReceiptLines: [], drugSupplierLinks: [], purchaseExpenseTypes: [],
  salesOrders: [], salesOrderLines: [], salesOrderAllocations: [],
  stockTransfers: [], stockTransferLines: [],
  stockCounts: [], stockCountLines: [],
  internalUses: [], internalUseLines: [], internalUseTypes: [],
  disposals: [], disposalLines: [], purchaseReturns: [], purchaseReturnLines: [],
  auditLogs: [],
  interactionPairs: [],
  dqgNationalDrugs: [], dqgNationalUnits: [],
  dqgTransactions: [], dqgMasterDataSyncedAt: undefined,
  dqgConnections: [], dqgChainAccount: undefined, dqgLoginFailures: {},
  settings: defaultStoreSettings(),
}

export function resetStore(): void {
  store.branches = seedBranches()
  store.users = seedUsers()
  store.roles = seedRoles()
  store.passwords = {}
  store.units = seedUnits()
  store.branchProducts = []
  store.drugCategories = seedDrugCategories()
  store.routes = seedRoutes()
  store.locations = seedLocations()
  const { drugs, conversions } = seedDrugs()
  const goods = seedGoods()
  store.drugs = [...drugs, ...goods.drugs]
  store.drugUnitConversions = [...conversions, ...goods.conversions]
  // Sau khi seed thuốc: nhà sản xuất dựng từ tên hãng của thuốc.
  store.manufacturers = seedManufacturers()
  store.suppliers = seedSuppliers()
  store.supplierGroups = seedSupplierGroups()
  // Không seed công nợ: phiếu thanh toán sinh khi xác nhận phiếu nhập / lập từ trang NCC.
  store.supplierPayments = []
  store.supplierDebtAdjustments = []
  store.customers = seedCustomers()
  store.customerGroups = seedCustomerGroups()
  store.customerAddresses = seedCustomerAddresses()
  // Sau khi seed thuốc: seed tồn kho tham chiếu drugId.
  const { lots, stockLevels, stockMovements } = seedStock()
  store.lots = lots
  store.stockLevels = stockLevels
  store.stockMovements = stockMovements
  store.goodsReceipts = []
  store.goodsReceiptLines = []
  store.drugSupplierLinks = []
  // Không seed loại chi phí: shop tự tạo trong Thiết lập → Mua hàng (như KiotViet).
  store.purchaseExpenseTypes = []
  // Không seed hoá đơn: demo bắt đầu từ sổ sạch.
  store.salesOrders = []
  store.salesOrderLines = []
  store.salesOrderAllocations = []
  // Không seed phiếu điều chuyển.
  store.stockTransfers = []
  store.stockTransferLines = []
  // Không seed phiếu kiểm kê.
  store.stockCounts = []
  store.stockCountLines = []
  // Không seed phiếu xuất dùng nội bộ; seed 2 loại xuất mặc định.
  store.internalUses = []
  store.internalUseLines = []
  store.internalUseTypes = seedInternalUseTypes()
  // Không seed phiếu xuất huỷ — tồn seed đã có lô hết hạn để thử.
  store.disposals = []
  store.disposalLines = []
  // Không seed phiếu trả hàng nhập.
  store.purchaseReturns = []
  store.purchaseReturnLines = []
  store.auditLogs = []
  store.interactionPairs = seedInteractionPairs()
  // Sau khi seed thuốc: danh mục quốc gia dựng từ thuốc của ta.
  store.dqgNationalDrugs = seedDqgNationalDrugs(store.drugs.filter((d) => d.type === 'drug'))
  linkSeedDrugsToNational(store.drugs, store.dqgNationalDrugs, ['d-001', 'd-002', 'd-003', 'd-004'])
  store.drugCosts = seedDrugCosts(store.drugs, store.drugUnitConversions, store.stockLevels)
  // Sau giá vốn: bảng "Giá sỉ" tính từ giá vốn.
  const priceSeed = seedPriceBooks(store.drugs, store.drugUnitConversions, store.drugCosts)
  store.priceBooks = priceSeed.books
  store.priceBookItems = priceSeed.items
  store.dqgNationalUnits = seedDqgNationalUnits()
  // Không seed chứng từ liên thông: bản ghi sinh ra khi xác nhận chứng từ.
  store.dqgTransactions = []
  store.dqgMasterDataSyncedAt = new Date().toISOString()
  const dqgSeed = seedDqgConnections()
  store.dqgConnections = dqgSeed.connections
  store.dqgChainAccount = dqgSeed.chainAccount
  store.dqgLoginFailures = {}
  // Mặc định như KiotViet nhà thuốc: bật quản lý theo lô.
  store.settings = defaultStoreSettings()
}

resetStore()
