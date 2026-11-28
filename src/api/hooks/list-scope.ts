/**
 * Tuỳ chọn phạm vi cho hook danh sách phiếu. Mặc định chỉ gọi khi có `branchId` (như cũ). Màn hỗ trợ Toàn chuỗi
 * truyền `enabled: scope.ready` để gọi cả khi `branchId` null (= toàn chuỗi, không gửi branchId). `branchId` vẫn nằm
 * trong queryKey (qua params) nên null và id là hai cache khác nhau.
 */
export interface ListScopeOpts {
  enabled?: boolean
}
