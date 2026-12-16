import { describe, expect, it, vi } from 'vitest'
import type { PermissionCode, Session } from '@/api/contract'
import { sidebarData } from './data/sidebar-data'
import { filterNavItemsByPermission } from './nav-permission-filter'

const mk = (branchScope: Session['branchScope']): Session => ({
  user: { id: 'u', username: 'u', fullName: 'U', email: 'u@x.vn', roleIds: ['r'], branchIds: [], isActive: true },
  roles: [{ id: 'r', name: 'R' }],
  permissions: ['product:read'] as PermissionCode[],
  isSuperAdmin: false,
  branchScope,
})

const titles = (s: Session) =>
  filterNavItemsByPermission(sidebarData.navGroups.flatMap((g) => g.items), s)
    .flatMap((i) => i.items ?? [i])
    .map((i) => i.title)

describe('menu Thiết lập giá', () => {
  it('chỉ vai trò toàn chuỗi thấy', () => {
    expect(titles(mk('ALL'))).toContain('Thiết lập giá')
    expect(titles(mk('BRANCH'))).not.toContain('Thiết lập giá')
    expect(titles(mk('BRANCH'))).toContain('Danh mục hàng hoá')
  })
})

describe('mục "Sắp có"', () => {
  const all = sidebarData.navGroups.flatMap((g) => g.items.flatMap((i) => [i, ...(i.items ?? [])]))
  const soonUrls = all.filter((i) => i.comingSoon).map((i) => i.url)

  // So bằng đường dẫn vì tên có thể trùng mục thật (vd "Hàng hóa" ở Cài đặt).
  const urls = (s: Session) =>
    filterNavItemsByPermission(sidebarData.navGroups.flatMap((g) => g.items), s).flatMap((i) => i.items ?? [i]).map((i) => i.url)

  it('khai báo vẫn còn trong sidebar-data để bật lại sau', () => {
    expect(soonUrls.length).toBeGreaterThan(0)
  })

  it('không hiện ở menu của bất kỳ vai trò nào', () => {
    for (const scope of ['ALL', 'BRANCH'] as const) {
      const shown = urls(mk(scope))
      for (const url of soonUrls) expect(shown).not.toContain(url)
    }
  })

  it('mục thật cùng tên vẫn hiện', () => {
    // Tắt mock: khi chạy dữ liệu giả, màn Cài đặt này bị ẩn khỏi menu.
    vi.stubEnv('VITE_ENABLE_MOCKS', 'false')
    expect(urls(mk('ALL'))).toContain('/settings/products')
    vi.unstubAllEnvs()
  })
})
