import { useMemo } from 'react'
import { useCustomers } from '@/api/hooks/use-customers'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useCartStore } from '@/stores/cart-store'

/**
 * Giỏ có thuốc kê đơn / kiểm soát không, và khách đã chọn có đủ thông tin chưa.
 * Thuốc kiểm soát phải có khách CÓ số điện thoại (sổ theo dõi thuốc hướng thần).
 */
export function useCartCompliance() {
  const lines = useCartStore((s) => s.lines)
  const customerId = useCartStore((s) => s.customerId)
  const { drugById } = useDrugCatalog()
  const { data: customers } = useCustomers()

  return useMemo(() => {
    const drugIds = [...new Set(lines.map((l) => l.drugId))]
    const drugs = drugIds.map((id) => drugById.get(id)).filter((d) => !!d)
    const customer = customers?.find((c) => c.id === customerId)
    return {
      rxDrugs: drugs.filter((d) => d.isPrescriptionOnly),
      controlledDrugs: drugs.filter((d) => d.isControlled),
      customer,
      customerHasPhone: Boolean(customer?.phone?.trim()),
    }
  }, [lines, customerId, drugById, customers])
}
