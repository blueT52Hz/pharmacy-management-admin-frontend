/**
 * Gương của `@IsUrl({ protocols: ['https'], require_protocol: true })` ở backend (luật mặc định của validator.js).
 * Kiểm trên chuỗi người dùng gõ vì `new URL` tự sửa nhiều dạng sai (vd "https://1.2.3" thành một địa chỉ IP).
 * Backend vẫn là nơi quyết định cuối cùng.
 */
const MAX_URL_LENGTH = 2083
const IPV4 = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/
/** Nhãn tên miền: chữ và số (kể cả Unicode), không gạch dưới, không bắt đầu hay kết thúc bằng gạch ngang. */
const HOST_LABEL = /^(?!-)[\p{L}\p{M}\p{N}-]{1,63}(?<!-)$/u
const TOP_LEVEL_LABEL = /^([\p{L}\p{M}]{2,}|xn--[a-z0-9-]{2,})$/iu

function parses(value: string): boolean {
  try {
    new URL(value)
    return true
  } catch {
    return false
  }
}

export function isHttpsUrl(value: string): boolean {
  if (value.length > MAX_URL_LENGTH || /[\s<>]/.test(value)) return false
  const authority = /^https:\/\/([^/?#]*)/i.exec(value)?.[1]
  if (authority === undefined) return false
  // Bỏ phần "user:pass@" nếu có, rồi tách máy chủ và cổng.
  const parts = /^(\[[0-9a-f:.]+\]|[^:[\]]*)(?::(\d*))?$/i.exec(authority.slice(authority.lastIndexOf('@') + 1))
  if (!parts) return false
  const [, host, port] = parts
  if (port && (Number(port) < 1 || Number(port) > 65535)) return false
  if (host.startsWith('[') || IPV4.test(host)) return parses(value)
  const labels = host.split('.')
  return (
    labels.length > 1 &&
    TOP_LEVEL_LABEL.test(labels[labels.length - 1]) &&
    labels.every((label) => HOST_LABEL.test(label)) &&
    parses(value)
  )
}
