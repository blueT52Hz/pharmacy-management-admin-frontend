import { describe, expect, it } from 'vitest'
import { newControlledIds } from './use-controlled-drug-alert'

describe('newControlledIds', () => {
  it('chỉ trả thuốc kiểm soát chưa báo', () => {
    expect(newControlledIds(['a', 'b'], new Set(['a']))).toEqual(['b'])
    expect(newControlledIds(['a'], new Set(['a']))).toEqual([])
  })
})
