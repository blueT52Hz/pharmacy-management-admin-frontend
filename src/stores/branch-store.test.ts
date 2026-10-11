import { beforeEach, describe, expect, it } from 'vitest'
import { resolveSelectedBranch, useBranchStore } from './branch-store'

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
