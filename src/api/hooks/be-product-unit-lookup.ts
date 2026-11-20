import { beProductDetailSchema } from '@/api/adapters/be-product-adapter'
import { api } from '@/api/client'

/**
 * Tra qua lại giữa (thuốc, ĐVT) FE và id `ProductUnit` BE — dùng chung phiếu nhập (đợt 4) và đơn bán (đợt 7, R15).
 * Id quy đổi đã nạp vào store mock chính là id `ProductUnit` (đợt 3); thuốc chưa có trong store (vừa tạo)
 * thì đọc `/product/:id`.
 */
export interface ProductUnitResolver {
  /** (drugId, unitId) → productUnitId BE; không thấy → undefined. */
  resolveProductUnitId: (drugId: string, unitId: string) => string | undefined
  /** productUnitId BE → unitId FE; không thấy → undefined. */
  unitIdOf: (productUnitId: string) => string | undefined
}

export async function buildProductUnitResolver(lines: { drugId: string; unitId: string }[]): Promise<ProductUnitResolver> {
  // F6: cầu nối chạy nền — chờ nạp xong mới đọc store (lỗi → reject, không đọc dữ liệu seed).
  await (await import('@/mocks/bridge/catalog-bridge')).waitCatalogBridge()
  const { store } = await import('@/mocks/store')
  const map = new Map<string, string>()
  const reverse = new Map<string, string>()
  const put = (drugId: string, unitId: string, id: string) => {
    map.set(`${drugId}|${unitId}`, id)
    reverse.set(id, unitId)
  }
  for (const c of store.drugUnitConversions) put(c.drugId, c.unitId, c.id)
  const missing = [...new Set(lines.map((l) => l.drugId))].filter(
    (drugId) => !lines.some((l) => l.drugId === drugId && map.has(`${drugId}|${l.unitId}`))
  )
  await Promise.all(
    missing.map(async (drugId) => {
      // Một thuốc lỗi (đã xoá, 403...) không được làm hỏng cả trang: adapter chịu được thiếu map.
      try {
        const p = beProductDetailSchema.parse((await api.get(`/product/${drugId}`)).data)
        for (const u of p.units) put(drugId, u.unit.id, u.id)
      } catch (error) {
        console.warn('[product-unit] không đọc được thuốc', drugId, error)
      }
    })
  )
  return {
    resolveProductUnitId: (drugId, unitId) => map.get(`${drugId}|${unitId}`),
    unitIdOf: (productUnitId) => reverse.get(productUnitId),
  }
}
