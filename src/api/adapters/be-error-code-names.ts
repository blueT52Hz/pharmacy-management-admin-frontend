/**
 * Bảng tra mã lỗi số của BE (`src/common/types/error-code.ts`) → mã chuỗi mà FE đang so khớp.
 *
 * Mặc định dùng đúng tên enum của BE. Mã nào FE (và mock) đã có tên riêng từ trước thì map về tên FE
 * để màn hình không phải sửa. Mỗi đợt tích hợp tự bổ sung mã nghiệp vụ của domain mình vào đây.
 */
export const BE_ERROR_CODE_NAMES: Record<number, string> = {
  // Chung — đổi về tên mock vẫn dùng
  1000: 'INTERNAL_SERVER_ERROR',
  1001: 'NOT_FOUND',
  1002: 'VALIDATION_ERROR',
  1003: 'UNAUTHORIZED',
  1004: 'FORBIDDEN',
  1005: 'METHOD_NOT_ALLOWED',
  1006: 'CONFLICT',
  1007: 'UNPROCESSABLE_ENTITY',
  1008: 'TOO_MANY_REQUESTS',
  1009: 'INTERNAL_SERVER_ERROR',

  // Auth / phiên
  1100: 'INVALID_CREDENTIALS',
  1101: 'AUTHZ_NOT_FOUND',
  1102: 'INVALID_PASSWORD',
  1200: 'USER_NOT_FOUND',
  1300: 'INVALID_TOKEN',
  1301: 'TOKEN_EXPIRED',
  1302: 'TOKEN_REUSED',
  1303: 'SESSION_REVOKED',

  // Phân quyền
  1500: 'FORBIDDEN',
  1501: 'PERMISSION_NOT_DECLARED',
  1502: 'ROLE_NOT_FOUND',
  1503: 'PERMISSION_NOT_FOUND',
  1504: 'ROLE_NOT_EDITABLE',
  1505: 'CANNOT_CHANGE_OWN_ROLE',
  1506: 'BRANCH_ACCESS_DENIED',
  1507: 'BRANCH_NOT_ASSIGNED',
  1508: 'ROLE_LEVEL_FORBIDDEN',
  1509: 'PERMISSION_NOT_GRANTABLE',
  1510: 'ROLE_IN_USE',

  // CRUD dùng chung
  1600: 'NOT_FOUND',
  1601: 'DUPLICATE_CODE',
  1602: 'INVALID_REFERENCE',
  1603: 'ROLE_NOT_ASSIGNABLE',
  1604: 'SUPER_ADMIN_PROTECTED',
  1605: 'SELF_OPERATION_FORBIDDEN',

  // Kho (đợt 3 chỉ cần 1709 — xoá/đổi đơn vị gốc của sản phẩm đã phát sinh kho)
  1709: 'PRODUCT_HAS_STOCK',
}

/** Mã chưa có trong bảng vẫn giữ được thông tin: `BE_<số>`. */
export const beErrorCodeName = (code: number) => BE_ERROR_CODE_NAMES[code] ?? `BE_${code}`
