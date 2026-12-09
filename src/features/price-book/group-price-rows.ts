import type { GroupedPriceRow, PriceRow } from '@/api/contract'

export type PriceTableRow = { kind: 'parent' | 'child'; group: GroupedPriceRow; unit: PriceRow }

function orderedUnits(group: GroupedPriceRow) {
  return [...group.units].sort((a, b) =>
    a.factor - b.factor || a.unitName.localeCompare(b.unitName, 'vi') || a.unitId.localeCompare(b.unitId)
  )
}

export const baseUnitOf = (group: GroupedPriceRow) => orderedUnits(group)[0]
export const childUnitsOf = (group: GroupedPriceRow) => orderedUnits(group).slice(1)

export function flattenGroups(groups: GroupedPriceRow[], expandedIds: ReadonlySet<string>): PriceTableRow[] {
  return groups.flatMap((group) => {
    const [base, ...children] = orderedUnits(group)
    if (!base) return []
    const rows: PriceTableRow[] = [{ kind: 'parent', group, unit: base }]
    if (expandedIds.has(group.drugId)) {
      for (const unit of children) rows.push({ kind: 'child', group, unit })
    }
    return rows
  })
}
