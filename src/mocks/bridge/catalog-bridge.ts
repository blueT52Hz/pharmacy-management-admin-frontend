import type { z } from 'zod'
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
 *
 * F6 (20/11): KHÔNG chặn đăng nhập / F5 nữa — chạy nền; request tới handler mock bị giữ lại ở cổng
 * (`mocks/handlers/index.ts`) tới khi nạp xong, nên màn hiện khung chờ thay vì dữ liệu seed. Lỗi / quá hạn →
 * trạng thái `failed`: cổng trả 503 (KHÔNG BAO GIỜ trả dữ liệu seed giả), layout hiện thanh báo + nút Thử lại.
 */

const REQUIRED: MockDomain[] = ['branch', 'unit', 'drug-category', 'manufacturer']
/** Quá hạn mới coi là lỗi — dữ liệu lớn vẫn nạp được (màn chờ, không dùng seed). */
const TIMEOUT_MS = 60_000

export type CatalogBridgeStatus = 'idle' | 'loading' | 'ready' | 'failed'
let status: CatalogBridgeStatus = 'idle'
const listeners = new Set<(s: CatalogBridgeStatus) => void>()
function setStatus(next: CatalogBridgeStatus) {
  status = next
  listeners.forEach((l) => l(next))
}
/** Trạng thái nạp hiện tại (cổng MSW + thanh báo lỗi đọc). */
export const catalogBridgeStatus = () => status
/** Nghe đổi trạng thái; trả hàm huỷ. Cũng gọi khi phần nạp nền (bán 30 ngày) xong — xem `recentSalesLoaded`. */
export function onCatalogBridgeChange(listener: (s: CatalogBridgeStatus) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Cầu nối có chạy ở cấu hình này không (domain `product` thật và đủ domain phụ thuộc). */
export const catalogBridgeEnabled = () => isRealDomain('product') && REQUIRED.every((d) => isRealDomain(d))

/**
 * Chờ cầu nối rời `idle` (tối đa `maxMs`). Có access token nhưng session chưa nạp xong (`fetchSession`) thì cầu nối
 * chưa được gọi: request mock lúc này không được đọc store seed. Quá hạn thì thôi chờ để không treo vô hạn.
 */
export function waitCatalogBridgeStart(maxMs = 5000): Promise<void> {
  if (status !== 'idle') return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      off()
      resolve()
    }
    const off = onCatalogBridgeChange(done)
    const timer = setTimeout(done, maxMs)
  })
}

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
 * 3. NCC (đợt 4, khi `supplier` thật).
 * 4. Kho (đợt 4, khi `goods-receipt` thật).
 * Bước nào lỗi cũng là lỗi cả cầu nối (F6: không giữ NCC seed / tồn minh hoạ).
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
      // Không giữ NCC seed giả: báo lỗi cả cầu nối để người dùng thử lại.
      throw error
    }
  }

  // 4. Kho (đợt 4): tồn/lô BE thay tồn minh hoạ. Cần NCC thật (R22).
  if (isRealDomain('goods-receipt') && isRealDomain('supplier') && !isAbandoned()) {
    try {
      await loadBeStockIntoStore(isAbandoned)
    } catch (error) {
      if (isAbandoned()) return
      // Không giữ tồn minh hoạ: báo lỗi cả cầu nối.
      throw error
    }
  }
}

/**
 * 5. Bán 30 ngày (đợt 7 thật) chỉ cho cột "Dự kiến hết hàng" — nạp NỀN sau khi danh mục sẵn sàng, không bắt màn
 * chờ (sổ kho có thể hàng nghìn dòng). Xong thì báo listener để danh sách hàng hoá tải lại. Lỗi chỉ cảnh báo.
 */
async function loadRecentSalesInBackground(isAbandoned: () => boolean): Promise<void> {
  if (!isRealDomain('goods-receipt') || !isRealDomain('supplier') || !isRealDomain('sales-order')) return
  try {
    await loadBeRecentSalesIntoStore(isAbandoned)
    if (!isAbandoned()) listeners.forEach((l) => l(status))
  } catch (error) {
    console.warn('[catalog-bridge] không nạp được lượng bán gần đây từ sổ kho BE', error)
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
  lastSession = session
  loading ??= (async () => {
    let abandoned = false
    setStatus('loading')
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('quá hạn')), TIMEOUT_MS)
    )
    try {
      await Promise.race([loadCatalog(() => abandoned), timeout])
      pinSessionBranch(session)
      setStatus('ready')
      void loadRecentSalesInBackground(() => abandoned || loadedFor !== session.user.id)
    } catch (error) {
      abandoned = true
      console.warn('[catalog-bridge] không nạp được dữ liệu từ BE', error)
      // Bỏ dữ liệu nạp dở / seed: cổng MSW trả 503 cho tới khi Thử lại thành công.
      resetStore()
      setStatus('failed')
    }
  })()
  return loading
}

let lastSession: Session | null = null

/**
 * Chờ cầu nối nạp xong (đọc store mock trực tiếp, vd tra đơn vị / giá vốn). Chưa từng chạy (domain `product`
 * mock) → xong ngay. Lỗi → reject để caller báo lỗi thay vì dùng dữ liệu seed.
 */
export async function waitCatalogBridge(): Promise<void> {
  if (loading) await loading
  if (status === 'failed') throw new Error('Không tải được dữ liệu từ máy chủ - bấm Thử lại ở đầu trang')
}

/** Nút "Thử lại" ở thanh báo lỗi: nạp lại từ đầu cho phiên hiện tại. */
export function retryCatalogBridge(): Promise<void> {
  if (!lastSession || status === 'loading') return loading ?? Promise.resolve()
  loading = null
  loadedFor = null
  return ensureCatalogBridge(lastSession)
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
 * Sau khi sửa thuốc nhập tay dùng chung (khối `drug` / `resolution`): BE đồng bộ cờ kê đơn / kiểm soát cho MỌI sản phẩm
 * gắn thuốc và số sản phẩm gắn thuốc cũ/mới đổi - nạp lại các sản phẩm khác trong store gắn thuốc cũ, thuốc mới (sau
 * khi `productId` đã nạp lại) hoặc thuốc trong `drugIds`, để POS và các màn mock không đọc cờ cũ.
 */
export async function upsertBridgedDrugSiblings(productId: string, drugIds: string[]): Promise<void> {
  const ids = new Set(drugIds.filter(Boolean))
  const current = store.drugs.find((d) => d.id === productId)?.catalogDrugId
  if (current) ids.add(current)
  const siblings = store.drugs
    .filter((d) => d.id !== productId && d.catalogDrugId && ids.has(d.catalogDrugId))
    .map((d) => d.id)
  await Promise.all(siblings.map((id) => upsertBridgedProduct(id)))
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
