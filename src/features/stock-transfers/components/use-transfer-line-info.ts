import { useMemo } from 'react'
import type { StockTransferLine } from '@/api/contract'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useLots } from '@/api/hooks/use-lots'

export type TransferLineInfo = {
  drugName: string
  lotNumber: string
  /** Rỗng nếu chưa tra được lô. */
  expDate: string
}

/**
 * Tra tên thuốc, số lô, HSD cho dòng phiếu (dòng chỉ có id).
 * Dùng /lots chứ không dùng /stock: lô chưa có tồn ở chi nhánh nhận vẫn phải hiện được.
 */
export function useTransferLineInfo() {
  const { data: drugPage } = useDrugs({ page: 1, pageSize: 200 })
  const { data: lots } = useLots()

  return useMemo(() => {
    const drugs = new Map((drugPage?.items ?? []).map((d) => [d.id, d.name]))
    const lotById = new Map((lots ?? []).map((l) => [l.id, l]))
    return (
      line: Pick<StockTransferLine, 'drugId' | 'lotId'> &
        Partial<Pick<StockTransferLine, 'drugName' | 'lotNumber' | 'expDate'>>
    ): TransferLineInfo => {
      // Dòng phiếu BE đã kèm tên thuốc/lô/HSD → dùng thẳng, không tra store mock.
      if (line.drugName) {
        return {
          drugName: line.drugName,
          lotNumber: line.lotNumber ?? '',
          expDate: line.expDate ?? '',
        }
      }
      const lot = lotById.get(line.lotId)
      return {
        drugName: drugs.get(line.drugId) ?? '—',
        lotNumber: lot?.lotNumber ?? '—',
        expDate: lot?.expDate ?? '',
      }
    }
  }, [drugPage, lots])
}
