import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { Role } from '@/api/contract'

const h = vi.hoisted(() => ({ perms: ['dqg:connect', 'dqg:read'] as string[] }))

vi.mock('@/api/hooks/use-roles', () => ({
  useRolePermissions: () => ({ data: { permissionCodes: h.perms }, isLoading: false, isError: false }),
  useUpdateRolePermissions: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))
vi.mock('./use-role-edit-block', () => ({ useRoleEditBlock: () => null }))
vi.mock('./use-disabled-permission-codes', () => ({ useDisabledPermissionCodes: () => new Set() }))

import { RolePermissionsDialog } from './role-permissions-dialog'

const role = { code: 'MANAGER', name: 'Quản lý', description: '', level: 1 } as unknown as Role

async function openConfirm() {
  const s = await render(<RolePermissionsDialog open onOpenChange={vi.fn()} currentRow={role} />)
  // Bỏ chọn dqg:read để có thay đổi và mở bước xác nhận.
  await s.getByLabelText('Xem ghép mã và nhật ký liên thông Dược Quốc gia').click()
  await userEvent.click(s.getByRole('button', { name: 'Lưu', exact: true }))
  return s
}

describe('RolePermissionsDialog - quyền chỉ superadmin', () => {
  it('vai trò đang có dqg:connect: bước xác nhận báo sẽ bỏ quyền đó', async () => {
    h.perms = ['dqg:connect', 'dqg:read']
    const s = await openConfirm()
    await expect.element(s.getByText(/Sẽ bỏ quyền chỉ dành cho Quản trị toàn hệ thống/)).toBeInTheDocument()
  })

  it('vai trò không có quyền đó: không có dòng cảnh báo', async () => {
    h.perms = ['dqg:read']
    const s = await openConfirm()
    await expect.element(s.getByText(/Lưu quyền của vai trò/)).toBeInTheDocument()
    expect(s.getByText(/Sẽ bỏ quyền chỉ dành cho/).query()).toBeNull()
  })
})
