import { describe, expect, it } from 'vitest'
import type { User } from '@/api/contract'
import { actorsInBranches } from './actor-filter'

const user = (id: string, branchId: string | null) => ({ id, fullName: id, branchId }) as unknown as User

describe('actorsInBranches', () => {
  const users = [user('nv-a', 'b1'), user('nv-b', 'b2'), user('admin', null)]

  it('không lọc chi nhánh → mọi người', () => {
    expect(actorsInBranches(users).map((u) => u.id)).toEqual(['nv-a', 'nv-b', 'admin'])
    expect(actorsInBranches(users, []).map((u) => u.id)).toEqual(['nv-a', 'nv-b', 'admin'])
  })

  it('lọc chi nhánh → nhân viên chi nhánh đó + người toàn chuỗi', () => {
    expect(actorsInBranches(users, ['b1']).map((u) => u.id)).toEqual(['nv-a', 'admin'])
    expect(actorsInBranches(users, ['b1', 'b2']).map((u) => u.id)).toEqual(['nv-a', 'nv-b', 'admin'])
  })
})
