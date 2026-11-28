import type { BranchViewScope } from '@/hooks/use-branch-view-scope'

/** Phụ đề Báo cáo theo phạm vi đang xem (mặc định lọc chi nhánh khác nhau giữa Toàn chuỗi và chế độ chi nhánh). */
export function reportsDescription(scope: BranchViewScope): string {
  return scope.ready && scope.branchId === null
    ? 'Toàn chuỗi: mặc định gộp mọi chi nhánh, kèm bảng theo từng chi nhánh — lọc chi nhánh ở góc phải'
    : 'Doanh thu, tồn kho và hàng cận hạn — mặc định của chi nhánh đang chọn'
}
