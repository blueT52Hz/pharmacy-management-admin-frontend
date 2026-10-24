import { toast } from 'sonner'
import { z } from 'zod'
import {
  branchSchema, drugCategorySchema, manufacturerSchema, unitSchema, type Session,
} from '@/api/contract'
import { toBridgedDrug } from '@/api/adapters/be-product-adapter'
import { fetchAllBePages } from '@/api/hooks/be-fetch-all-pages'
import { fetchAllBeProductsWithUnits, fetchBeProduct } from '@/api/hooks/use-products-be'
import { isRealDomain, type MockDomain } from '@/api/real-domains'
import { resetStore, store } from '@/mocks/store'
import { addDerivedForDrug, rebuildDerivedForCatalog } from './catalog-bridge-derived'
import { remapSeedBranchIds, seedBranchMap } from './remap-seed-branch-ids'
import { loadBeStockIntoStore } from './stock-bridge'
import { loadBeRecentSalesIntoStore } from './stock-bridge-recent-sales'
import { loadBridgedSuppliers } from './supplier-bridge'

/**
 * Cầu nối danh mục BE → store mock (đợt 3). Khi domain `product` chạy thật, các màn còn mock (POS, tồn kho,
 * nhập hàng, chuyển kho, kiểm kho, bảng giá) phải thấy đúng thuốc/đơn vị/nhóm/chi nhánh của BE thay vì seed.
 * Chạy 1 lần mỗi lần tải trang (store mock cũng seed lại mỗi lần tải trang); `fetchSession` chờ xong rồi
 * mới vào app. Lỗi/quá hạn → giữ seed cũ, báo toast, KHÔNG chặn đăng nhập.
 */

const REQUIRED: MockDomain[] = ['branch', 'unit', 'drug-category', 'manufacturer']
const TIMEOUT_MS = 15_000

let loading: Promise<void> | null = null
/** User đã nạp cầu nối trong tab này. */
let loadedFor: string | null = null

/** Mọi bản ghi của list BE (lặp trang, không cắt ở 100 như đợt 3). */
const listAll = <T extends z.ZodTypeAny>(path: string, schema: T): Promise<z.infer<T>[]> =>
  fetchAllBePages(path, schema)

/**
 * Ba bước, mỗi bước tải xong mới ghi store:
 * 1. Chi nhánh — áp NGAY, kể cả khi bước 2 lỗi: ô chọn chi nhánh đã là UUID BE (đợt 2), seed mock phải
 *    được ghép sang chi nhánh thật thì POS/tồn kho mới còn hàng.
 * 2. Đơn vị, nhóm, nhà sản xuất, thuốc — áp một lần; quá hạn/lỗi thì giữ seed.
 * 3. NCC (đợt 4, khi `supplier` thật) — lỗi chỉ giữ NCC seed + cờ toast, danh mục ở bước 2 vẫn giữ.
 * 4. Kho (đợt 4, khi `goods-receipt` thật) — lỗi chỉ giữ tồn minh hoạ + cờ toast.
 */
async function loadCatalog(isAbandoned: () => boolean): Promise<void> {
  const branches = await listAll('/branch', branchSchema)
  if (isAbandoned()) return
  const activeBranchIds = branches
    .filter((b) => b.status === 'ACTIVE')
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((b) => b.id)
  remapSeedBranchIds(seedBranchMap(activeBranchIds))
  store.branches = branches

  const [units, categories, manufacturers, products] = await Promise.all([
    listAll('/unit', unitSchema),
    listAll('/category', drugCategorySchema),
    listAll('/manufacturer', manufacturerSchema),
    fetchAllBeProductsWithUnits(),
  ])
  if (isAbandoned()) return

  store.units = units
  store.drugCategories = categories.map(({ productCount: _count, ...c }) => c)
  store.manufacturers = manufacturers

  const bridged = products.map((p) => toBridgedDrug(p))
  store.drugs = bridged.map((b) => b.drug)
  store.drugUnitConversions = bridged.flatMap((b) => b.conversions)
  rebuildDerivedForCatalog()

  if (isRealDomain('supplier') && !isAbandoned()) {
    try {
      await loadBridgedSuppliers(isAbandoned)
    } catch (error) {
      if (isAbandoned()) return
      console.warn('[catalog-bridge] không nạp được NCC BE, dùng NCC seed mock', error)
      failureNotice = true
    }
  }

  // 4. Kho (đợt 4): tồn/lô BE thay tồn minh hoạ. Cần NCC thật (R22); lỗi → giữ tồn minh hoạ + cờ toast.
  if (isRealDomain('goods-receipt') && isRealDomain('supplier') && !isAbandoned()) {
    try {
      await loadBeStockIntoStore(isAbandoned)
    } catch (error) {
      if (isAbandoned()) return
      console.warn('[catalog-bridge] không nạp được tồn kho BE, dùng tồn minh hoạ', error)
      failureNotice = true
      return
    }
    // 5. Bán 30 ngày (đợt 7 thật) cho cột "Dự kiến hết hàng" — lỗi chỉ cảnh báo, cột hiện trống.
    if (isRealDomain('sales-order') && !isAbandoned()) {
      try {
        await loadBeRecentSalesIntoStore(isAbandoned)
      } catch (error) {
        console.warn('[catalog-bridge] không nạp được lượng bán gần đây từ sổ kho BE', error)
      }
    }
  }
}

/** User phạm vi chi nhánh: user seed mà mock đóng vai (cùng vai trò) phải ở đúng chi nhánh thật của phiên. */
function pinSessionBranch(session: Session): void {
  const branchId = session.user.branchIds[0]
  if (session.branchScope !== 'BRANCH' || !branchId) return
  const role = session.roles[0]?.name
  const sameRole = store.users.filter((u) => u.roleCode === role)
  for (const u of sameRole.length > 0 ? sameRole : store.users.filter((u) => u.roleCode === 'SALES_STAFF')) {
    u.branchId = branchId
  }
}

export function ensureCatalogBridge(session: Session): Promise<void> {
  if (isRealDomain('supplier') && !isRealDomain('product')) {
    console.warn("[catalog-bridge] 'supplier' thật cần cả 'product' thật — bỏ qua cầu nối NCC")
  }
  if (!isRealDomain('product')) return Promise.resolve()
  const missing = REQUIRED.filter((d) => !isRealDomain(d))
  if (missing.length > 0) {
    console.warn(`[catalog-bridge] bỏ qua: 'product' thật cần cả ${missing.join(', ')} thật`)
    return Promise.resolve()
  }
  // Đổi người trong cùng tab (đăng xuất rồi đăng nhập, không reload): BE trả chi nhánh theo phạm vi người
  // gọi nên dữ liệu đã nạp thuộc người trước → seed lại store mock rồi nạp lại cho người mới.
  if (loadedFor !== null && loadedFor !== session.user.id) {
    resetStore()
    loading = null
  }
  loadedFor = session.user.id
  loading ??= (async () => {
    let abandoned = false
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('quá hạn')), TIMEOUT_MS)
    )
    try {
      await Promise.race([loadCatalog(() => abandoned), timeout])
    } catch (error) {
      abandoned = true
      console.warn('[catalog-bridge] không nạp được danh mục BE, dùng seed mock', error)
      // Cầu nối chạy trong beforeLoad (F5) — lúc đó <Toaster> chưa mount nên không toast ở đây.
      failureNotice = true
    }
  })()
  return loading.then(() => pinSessionBranch(session))
}

let failureNotice = false

/** Layout đã mount gọi để hiện toast lỗi cầu nối đúng một lần (xem AuthenticatedLayout). */
export function showCatalogBridgeFailure(): void {
  if (!failureNotice) return
  failureNotice = false
  toast.warning('Không nạp được danh mục BE cho các màn mock')
}

/**
 * Sau khi tạo/sửa thuốc ở /products: nạp lại đúng thuốc đó. Mã DQG: màn Ghép mã (còn mock) chỉ ghi store, nên
 * BE chưa có mã thì giữ mã đã ghép trong phiên.
 */
export async function upsertBridgedProduct(id: string): Promise<void> {
  const { drug, conversions } = toBridgedDrug(await fetchBeProduct(id))
  const prev = store.drugs.find((d) => d.id === id)
  if (prev) {
    Object.assign(prev, drug, { nationalDrugId: drug.nationalDrugId ?? prev.nationalDrugId })
    // Thuốc ngừng lúc nạp không được sinh tồn; kích hoạt lại trong phiên thì sinh bù (bỏ qua khi goods-receipt thật, R15).
    if (drug.status === 'active' && !store.stockLevels.some((l) => l.drugId === id)) {
      addDerivedForDrug(drug, conversions)
    }
    const prevUnitIds = new Map(
      store.drugUnitConversions.filter((c) => c.drugId === id).map((c) => [c.id, c.nationalUnitId])
    )
    store.drugUnitConversions = [
      ...store.drugUnitConversions.filter((c) => c.drugId !== id),
      ...conversions.map((c) => ({ ...c, nationalUnitId: prevUnitIds.get(c.id) })),
    ]
    return
  }
  store.drugs.push(drug)
  store.drugUnitConversions.push(...conversions)
  addDerivedForDrug(drug, conversions)
}

/**
 * Sau khi tạo/sửa/xoá đơn vị, nhóm hoặc nhà sản xuất ở BE: nạp lại cả danh sách đó vào store mock để các
 * màn mock (tên đơn vị ở phiếu, lọc thuốc theo nhóm cha…) thấy ngay. Danh sách nhỏ (≤100) nên nạp lại cả.
 */
export async function refreshCatalogRefs(kind: 'unit' | 'category' | 'manufacturer'): Promise<void> {
  if (kind === 'unit') store.units = await listAll('/unit', unitSchema)
  else if (kind === 'manufacturer') store.manufacturers = await listAll('/manufacturer', manufacturerSchema)
  else store.drugCategories = (await listAll('/category', drugCategorySchema)).map(({ productCount: _c, ...c }) => c)
}

/** Sau khi xoá mềm ở BE: bỏ khỏi danh mục mock; dữ liệu kho cũ giữ nguyên (lịch sử không mất). */
export function removeBridgedProduct(id: string): void {
  store.drugs = store.drugs.filter((d) => d.id !== id)
  store.drugUnitConversions = store.drugUnitConversions.filter((c) => c.drugId !== id)
}
