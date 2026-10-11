import { jwtPayloadSchema, type JwtPayload } from '@/api/contract'

/** base64url, không padding — giống JWT thật để DevTools đọc được. */
const b64url = (s: string) =>
  btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const unb64url = (s: string) =>
  atob(s.replace(/-/g, '+').replace(/_/g, '/'))

/**
 * Ký JWT GIẢ: không có chữ ký thật, chỉ để demo luồng auth.
 * Tuyệt đối không dùng làm mẫu cho backend.
 */
export function signToken(payload: JwtPayload): string {
  const header = b64url(JSON.stringify({ alg: 'none', typ: 'JWT' }))
  const body = b64url(JSON.stringify(payload))
  return `${header}.${body}.mock-signature`
}

export function decodeToken(token: string): JwtPayload | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const parsed = jwtPayloadSchema.safeParse(JSON.parse(unb64url(parts[1])))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export const isExpired = (p: JwtPayload) => p.exp * 1000 <= Date.now()
