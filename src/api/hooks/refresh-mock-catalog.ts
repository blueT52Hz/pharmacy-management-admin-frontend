import { isRealDomain } from '@/api/real-domains'

/**
 * Domain `product` thật: store mock đang giữ danh mục BE (cầu nối đợt 3). Sau khi sửa đơn vị/nhóm/nhà sản xuất
 * ở BE thì nạp lại danh sách đó vào store để các màn còn mock thấy ngay. Lỗi chỉ cảnh báo — BE đã ghi xong.
 * Import lười để bundle không kéo mocks/ khi tắt.
 */
export async function refreshMockCatalog(kind: 'unit' | 'category' | 'manufacturer'): Promise<void> {
  if (!isRealDomain('product')) return
  try {
    const { refreshCatalogRefs } = await import('@/mocks/bridge/catalog-bridge')
    await refreshCatalogRefs(kind)
  } catch (error) {
    console.warn('[catalog-bridge] không làm mới được danh mục trong store mock', kind, error)
  }
}
