import type { BranchViewScope } from '@/hooks/use-branch-view-scope'

/** Phụ đề theo phạm vi đang xem: Toàn chuỗi không được ghi "chi nhánh đang chọn". */
export function branchProductsDescription(scope: BranchViewScope): string {
  return scope.ready && scope.branchId === null
    ? 'Toàn chuỗi: hàng đã có lô ở ít nhất một chi nhánh, tồn cộng cả chuỗi — mở ▸ để xem từng chi nhánh'
    : 'Hàng đã có lô tại chi nhánh: tồn kho, giá vốn, giá nhập cuối, định mức tồn của chi nhánh đang chọn'
}
