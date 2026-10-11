import { describe, expect, it } from 'vitest'
import { decodeToken, signToken } from './jwt'
import type { JwtPayload } from '@/api/contract'

const payload: JwtPayload = {
  sub: 'u1',
  exp: Math.floor(Date.now() / 1000) + 3600,
}

describe('jwt giả', () => {
  it('ký rồi giải ra đúng payload', () => {
    expect(decodeToken(signToken(payload))).toEqual(payload)
  })

  it('có đúng 3 phần phân tách bởi dấu chấm', () => {
    expect(signToken(payload).split('.')).toHaveLength(3)
  })

  it('trả null khi token rác', () => {
    expect(decodeToken('khong-phai-jwt')).toBeNull()
  })

  it('trả null khi payload không khớp contract', () => {
    const bad = `${btoa('{}')}.${btoa('{"sub":"u1"}')}.sig`
    expect(decodeToken(bad)).toBeNull()
  })
})
