import { beforeEach, describe, expect, it } from 'vitest'
import type { Session } from '@/api/contract'
import { canUseChainView, isChainViewActive, resolveSelectedBranch, useBranchStore } from './branch-store'

describe('branch store', () => {
  beforeEach(() => useBranchStore.getState().clearBranch())

  it('mặc định chưa chọn chi nhánh', () => {
    expect(useBranchStore.getState().selectedBranchId).toBeNull()
  })

  it('chọn chi nhánh thì lưu lại', () => {
    useBranchStore.getState().selectBranch('b2')
    expect(useBranchStore.getState().selectedBranchId).toBe('b2')
  })

  it('clear trả về null', () => {
    useBranchStore.getState().selectBranch('b2')
    useBranchStore.getState().clearBranch()
    expect(useBranchStore.getState().selectedBranchId).toBeNull()
  })
})

describe('resolveSelectedBranch', () => {
  it('chọn chi nhánh đầu khi chưa chọn gì', () => {
    expect(resolveSelectedBranch(null, ['b1', 'b2'])).toBe('b1')
  })

  it('giữ nguyên khi chi nhánh đang chọn vẫn trong quyền', () => {
    expect(resolveSelectedBranch('b2', ['b1', 'b2'])).toBe('b2')
  })

  // Review Focus #2: đổi tài khoản trong cùng phiên
  it('chọn lại khi chi nhánh đang chọn ngoài danh sách được phép', () => {
    expect(resolveSelectedBranch('b3', ['b1'])).toBe('b1')
  })

  it('trả null khi không có chi nhánh nào được phép', () => {
    expect(resolveSelectedBranch('b3', [])).toBeNull()
  })

  it('trả null khi chưa chọn và danh sách rỗng', () => {
    expect(resolveSelectedBranch(null, [])).toBeNull()
  })
})

const session = (id: string, branchScope: Session['branchScope']): Session => ({
  user: { id, username: id, fullName: id, email: `${id}@x.vn`, roleIds: [], branchIds: [], isActive: true },
  roles: [], permissions: [], isSuperAdmin: false, branchScope,
})

describe('Toàn chuỗi (viewAll)', () => {
  beforeEach(() => {
    useBranchStore.getState().exitChainView()
    useBranchStore.getState().selectBranch('b1')
  })

  it('bật Toàn chuỗi KHÔNG đổi chi nhánh làm việc (selectedBranchId không bao giờ null vì toàn chuỗi)', () => {
    useBranchStore.getState().enterChainView('u1')
    const s = useBranchStore.getState()
    expect(s.viewAll).toBe(true)
    expect(s.viewAllUserId).toBe('u1')
    expect(s.selectedBranchId).toBe('b1')
  })

  it('chỉ có hiệu lực với phạm vi ALL', () => {
    useBranchStore.getState().enterChainView('u1')
    const s = useBranchStore.getState()
    expect(isChainViewActive(s, session('u1', 'ALL'))).toBe(true)
    expect(isChainViewActive(s, session('u1', 'BRANCH'))).toBe(false)
    expect(isChainViewActive(s, null)).toBe(false)
    expect(canUseChainView(session('u1', 'BRANCH'))).toBe(false)
  })

  it('đổi tài khoản → cờ của tài khoản trước không còn hiệu lực', () => {
    useBranchStore.getState().enterChainView('u1')
    expect(isChainViewActive(useBranchStore.getState(), session('u2', 'ALL'))).toBe(false)
  })

  it('tắt Toàn chuỗi giữ nguyên chi nhánh làm việc', () => {
    useBranchStore.getState().enterChainView('u1')
    useBranchStore.getState().exitChainView()
    const s = useBranchStore.getState()
    expect(s.viewAll).toBe(false)
    expect(s.viewAllUserId).toBeNull()
    expect(s.selectedBranchId).toBe('b1')
  })
})
