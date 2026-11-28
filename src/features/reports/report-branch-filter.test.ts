import { describe, expect, it } from 'vitest'
import { resolveReportBranchFilter } from './report-branch-filter'

const ALL = ['b1', 'b2', 'b3']

describe('resolveReportBranchFilter', () => {
  it('Toàn chuỗi, chưa chọn tay → gộp cả chuỗi (không gửi branchIds), bộ lọc hiện mọi chi nhánh', () => {
    expect(resolveReportBranchFilter({ picked: null, allIds: ALL, scopeBranchId: null })).toEqual({
      effective: ALL,
      branchIds: undefined,
    })
  })

  it('chế độ chi nhánh, chưa chọn tay → chi nhánh đang xem, gửi ngay cả khi danh sách chưa tải', () => {
    expect(resolveReportBranchFilter({ picked: null, allIds: ALL, scopeBranchId: 'b2' })).toEqual({
      effective: ['b2'],
      branchIds: ['b2'],
    })
    expect(resolveReportBranchFilter({ picked: null, allIds: [], scopeBranchId: 'b2' }).branchIds).toEqual(['b2'])
  })

  it('chọn tay: một phần → gửi đúng các id; đủ mọi chi nhánh hoặc rỗng → không gửi; bỏ id không còn', () => {
    expect(resolveReportBranchFilter({ picked: ['b1', 'b3'], allIds: ALL, scopeBranchId: null }).branchIds).toEqual([
      'b1',
      'b3',
    ])
    expect(resolveReportBranchFilter({ picked: ALL, allIds: ALL, scopeBranchId: 'b1' }).branchIds).toBeUndefined()
    expect(resolveReportBranchFilter({ picked: [], allIds: ALL, scopeBranchId: 'b1' }).branchIds).toBeUndefined()
    expect(resolveReportBranchFilter({ picked: ['gone', 'b1'], allIds: ALL, scopeBranchId: null })).toEqual({
      effective: ['b1'],
      branchIds: ['b1'],
    })
  })
})
