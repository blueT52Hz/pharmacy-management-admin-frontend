/**
 * Base64 cho chuỗi UTF-8. `btoa` chỉ nhận Latin-1 nên mật khẩu có dấu tiếng
 * Việt phải encode UTF-8 trước. Spec DQG: password gửi dạng Base64
 * ("123456a@" → "MTIzNDU2YUA=").
 */
export function toBase64Utf8(s: string): string {
  let bin = ''
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b)
  return btoa(bin)
}
