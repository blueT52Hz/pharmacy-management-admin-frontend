import type {
  AuditLog, Branch, Customer, DqgNationalDrug, DqgNationalUnit, Drug,
  DrugCategory, DrugUnitConversion,
  GoodsReceipt, GoodsReceiptLine, Lot, StockLevel, StockMovement,
  SalesOrder, SalesOrderAllocation, SalesOrderLine,
  StockCount, StockCountLine, StockTransfer, StockTransferLine,
  Supplier, Unit, User,
} from '@/api/contract'
import type {
  DqgChainAccountRecord,
  DqgConnectionRecord,
  DqgTransactionRecord,
} from './domain/dqg-types'
import { seedBranches } from './seed/branches'
import { seedDqgConnections } from './seed/dqg-connections'
import { seedCustomers } from './seed/customers'
import { seedDrugCategories } from './seed/drug-categories'
import { seedDqgNationalDrugs, seedDqgNationalUnits } from './seed/dqg-master-data'
import { seedDrugs } from './seed/drugs'
import { seedRoles, type StoredRole } from './seed/roles'
import { seedInteractionPairs, type InteractionPair } from './seed/drug-interactions'
import { seedStock } from './seed/stock'
import { seedSuppliers } from './seed/suppliers'
import { seedUnits } from './seed/units'
import { seedUsers } from './seed/users'

/**
 * State giả lập, sống trong RAM. Reload trang = seed lại sạch.
 * Các plan sau sẽ bổ sung orders... vào đây.
 *
 * stockLevels CHỈ được sửa qua recordMovement() (mocks/domain/stock.ts).
 */
export interface MockStore {
  branches: Branch[]
  users: User[]
  roles: StoredRole[]
  /** Mật khẩu của user tạo từ UI (userId → password). User seed dùng DEMO_PASSWORD. */
  passwords: Record<string, string>
  units: Unit[]
  drugCategories: DrugCategory[]
  drugs: Drug[]
  drugUnitConversions: DrugUnitConversion[]
  suppliers: Supplier[]
  customers: Customer[]
  lots: Lot[]
  stockLevels: StockLevel[]
  stockMovements: StockMovement[]
  goodsReceipts: GoodsReceipt[]
  goodsReceiptLines: GoodsReceiptLine[]
  salesOrders: SalesOrder[]
  salesOrderLines: SalesOrderLine[]
  salesOrderAllocations: SalesOrderAllocation[]
  stockTransfers: StockTransfer[]
  stockTransferLines: StockTransferLine[]
  stockCounts: StockCount[]
  stockCountLines: StockCountLine[]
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
}

export const store: MockStore = {
  branches: [], users: [], roles: [], passwords: {}, units: [],
  drugCategories: [], drugs: [], drugUnitConversions: [],
  suppliers: [], customers: [],
  lots: [], stockLevels: [], stockMovements: [],
  goodsReceipts: [], goodsReceiptLines: [],
  salesOrders: [], salesOrderLines: [], salesOrderAllocations: [],
  stockTransfers: [], stockTransferLines: [],
  stockCounts: [], stockCountLines: [],
  auditLogs: [],
  interactionPairs: [],
  dqgNationalDrugs: [], dqgNationalUnits: [],
  dqgTransactions: [], dqgMasterDataSyncedAt: undefined,
  dqgConnections: [], dqgChainAccount: undefined, dqgLoginFailures: {},
}

export function resetStore(): void {
  store.branches = seedBranches()
  store.users = seedUsers()
  store.roles = seedRoles()
  store.passwords = {}
  store.units = seedUnits()
  store.drugCategories = seedDrugCategories()
  const { drugs, conversions } = seedDrugs()
  store.drugs = drugs
  store.drugUnitConversions = conversions
  store.suppliers = seedSuppliers()
  store.customers = seedCustomers()
  // Sau khi seed thuốc: seed tồn kho tham chiếu drugId.
  const { lots, stockLevels, stockMovements } = seedStock()
  store.lots = lots
  store.stockLevels = stockLevels
  store.stockMovements = stockMovements
  store.goodsReceipts = []
  store.goodsReceiptLines = []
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
  store.auditLogs = []
  store.interactionPairs = seedInteractionPairs()
  // Sau khi seed thuốc: danh mục quốc gia dựng từ thuốc của ta.
  store.dqgNationalDrugs = seedDqgNationalDrugs(store.drugs)
  store.dqgNationalUnits = seedDqgNationalUnits()
  // Không seed chứng từ liên thông: bản ghi sinh ra khi xác nhận chứng từ.
  store.dqgTransactions = []
  store.dqgMasterDataSyncedAt = new Date().toISOString()
  const dqgSeed = seedDqgConnections()
  store.dqgConnections = dqgSeed.connections
  store.dqgChainAccount = dqgSeed.chainAccount
  store.dqgLoginFailures = {}
}

resetStore()
