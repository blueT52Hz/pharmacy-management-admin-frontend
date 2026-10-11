import { useMemo } from 'react'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useUnits } from '@/api/hooks/use-units'

/**
 * Tra thuốc và tên đơn vị theo id cho giỏ hàng, hoá đơn, in hoá đơn.
 * Danh mục chỉ vài chục thuốc nên lấy một trang lớn (cùng cách màn Tồn kho).
 */
export function useDrugCatalog() {
  const { data: drugPage } = useDrugs({ page: 1, pageSize: 200 })
  const { data: units } = useUnits()

  return useMemo(() => {
    const drugById = new Map((drugPage?.items ?? []).map((d) => [d.id, d]))
    const unitById = new Map((units ?? []).map((u) => [u.id, u]))
    return {
      units: units ?? [],
      drugById,
      drugName: (id: string) => drugById.get(id)?.name ?? '(thuốc đã xoá)',
      unitName: (id: string) => unitById.get(id)?.name ?? '?',
    }
  }, [drugPage, units])
}
