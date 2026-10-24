import { beSupplierSchema, toFeSupplier } from '@/api/adapters/be-supplier-adapter'
import { fetchAllBePages } from '@/api/hooks/be-fetch-all-pages'
import { store } from '@/mocks/store'

/**
 * Cầu nối NCC BE → `store.suppliers` (đợt 4). Màn mock còn tham chiếu NCC (trả hàng NCC, …) phải thấy
 * đúng NCC của BE thay vì seed. Nạp toàn bộ (kể cả ngừng hoạt động — chứng từ cũ vẫn trỏ tới).
 */

/** Thay `store.suppliers` bằng NCC BE. Lỗi → ném lên, caller (cầu nối danh mục) giữ seed + bật cờ toast. */
export async function loadBridgedSuppliers(isAbandoned: () => boolean = () => false): Promise<void> {
  const all = await fetchAllBePages('/supplier', beSupplierSchema, { sort: 'code:asc' })
  if (isAbandoned()) return // quá hạn: bỏ kết quả muộn, không ghi đè store
  store.suppliers = all.map(toFeSupplier)
}

/** Sau khi tạo/sửa/ngừng/xoá NCC ở BE: nạp lại cả danh sách (nhỏ) để màn mock thấy ngay. */
export const refreshBridgedSuppliers = (): Promise<void> => loadBridgedSuppliers()
