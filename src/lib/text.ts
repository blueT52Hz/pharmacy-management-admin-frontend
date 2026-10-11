/**
 * Bỏ dấu và hạ chữ thường để so khớp. Dùng cho MỌI tìm kiếm trong app —
 * người dùng Việt gõ nhanh thì không bỏ dấu.
 *
 * Lưu ý: 'đ'/'Đ' KHÔNG bị NFD tách ra (nó là ký tự riêng, không phải d + dấu)
 * nên phải thay tay, nếu không gõ "dong" sẽ không ra "Đồng".
 */
export function normalizeVi(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

export const containsVi = (haystack: string, needle: string): boolean =>
  normalizeVi(haystack).includes(normalizeVi(needle))
