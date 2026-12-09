import { describe, expect, it } from 'vitest'
import type { GroupedPriceRow, PriceRow } from '@/api/contract'
import { baseUnitOf, childUnitsOf, flattenGroups } from './group-price-rows'

function unit(unitId: string, unitName: string, factor: number): PriceRow {
  return { unitId, unitName, factor, drugId: 'a', code: 'A', name: 'Thuốc A', generalPrice: 1000 }
}

const units = [unit('4', 'Hộp', 100), unit('3', 'Vỉ', 10), unit('2', 'Gói', 10), unit('1', 'Viên', 1)]
const group: GroupedPriceRow = { drugId: 'a', code: 'A', name: 'Thuốc A', units }

describe('price row groups', () => {
  it('orders by factor, then unit name and id without changing the source', () => {
    expect(baseUnitOf(group)).toBe(units[3])
    expect(childUnitsOf(group).map(u => u.unitId)).toEqual(['2', '3', '4'])
    expect(baseUnitOf({ ...group, units: [unit('b', 'Viên', 1), unit('a', 'Viên', 1)] }).unitId).toBe('a')
    expect(group.units[0].unitId).toBe('4')
  })
  it('renders one parent per drug, and only the other units when expanded', () => {
    const single = { ...group, drugId: 'b', units: [units[0]] }
    const rows = (expanded: string[]) => flattenGroups([group, single], new Set(expanded))
      .map(r => [r.group.drugId, r.kind, r.unit.unitId])
    expect(rows([])).toEqual([['a', 'parent', '1'], ['b', 'parent', '4']])
    expect(rows(['a', 'b'])).toEqual([
      ['a', 'parent', '1'], ['a', 'child', '2'], ['a', 'child', '3'], ['a', 'child', '4'], ['b', 'parent', '4'],
    ])
  })
})
