import { describe, expect, it } from 'vitest'
import type { SalesOrderDetail } from '@/api/contract'
import { minutesLeft, myPendingOrders, visiblePendingOrders } from './pos-pending-orders'

const o = (id: string, status: string, createdBy: string, soldAt: string) =>
  ({ id, status, createdBy, soldAt }) as unknown as SalesOrderDetail

describe('myPendingOrders', () => {
  it('chỉ đơn chờ của mình, cũ nhất trước', () => {
    const list = [
      o('a', 'draft', 'me', '2026-11-20T03:10:00Z'),
      o('b', 'completed', 'me', '2026-11-20T03:00:00Z'),
      o('c', 'draft', 'other', '2026-11-20T03:00:00Z'),
      o('d', 'draft', 'me', '2026-11-20T03:05:00Z'),
    ]
    expect(myPendingOrders(list, 'me').map((x) => x.id)).toEqual(['d', 'a'])
    expect(myPendingOrders(list, undefined)).toEqual([])
  })
})

describe('minutesLeft', () => {
  it('30 phút kể từ lúc lập, không âm', () => {
    const now = Date.parse('2026-11-20T03:20:00Z')
    expect(minutesLeft('2026-11-20T03:00:00Z', now)).toBe(10)
    expect(minutesLeft('2026-11-20T02:00:00Z', now)).toBe(0)
  })
})

describe('visiblePendingOrders', () => {
  const list = [
    o('a', 'draft', 'me', '2026-11-20T03:10:00Z'),
    o('b', 'completed', 'other', '2026-11-20T03:00:00Z'),
    o('c', 'draft', 'other', '2026-11-20T03:00:00Z'),
  ]
  it('nhân viên: chỉ đơn của mình', () => {
    expect(visiblePendingOrders(list, 'me', false).map((x) => x.id)).toEqual(['a'])
  })
  it('quản lý (order:handle-others): mọi đơn chờ của chi nhánh, cũ nhất trước', () => {
    expect(visiblePendingOrders(list, 'me', true).map((x) => x.id)).toEqual(['c', 'a'])
  })
})
