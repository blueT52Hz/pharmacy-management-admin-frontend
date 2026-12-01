import type { ResolvedProduct, ResolveStatus } from '@/api/hooks/use-branch-product-search'
import type { ResolvedMap } from '@/components/stock-doc/doc-excel-resolve'

/** Một mục kết quả `resolve` của BE cho test Excel. `id` mặc định theo mã. */
export function resolved(code: string, status: ResolveStatus, o: { id?: string; drugCode?: string; matchedBy?: 'code' | 'barcode' | null; hasLot?: boolean } = {}): ResolvedProduct {
  const has = status !== 'not_found'
  return {
    code,
    status,
    matchedBy: has ? (o.matchedBy ?? 'code') : null,
    drug: has
      ? {
          id: o.id ?? `id-${code}`, code: o.drugCode ?? code, name: `Hàng ${o.drugCode ?? code}`, barcode: '', registrationNumber: '', image: null,
          type: 'medicine', status: status === 'inactive' ? 'INACTIVE' : 'ACTIVE', unit: { id: 'u1', code: 'V', name: 'Viên' },
          qtyOnHand: 0, hasLot: o.hasLot ?? true, lastPurchaseCost: null, avgCost: null,
        }
      : undefined,
  }
}

export const mapOf = (...items: ResolvedProduct[]): ResolvedMap => new Map(items.map((i) => [i.code.trim().toLowerCase().replace(/\s+/g, ' '), i]))
