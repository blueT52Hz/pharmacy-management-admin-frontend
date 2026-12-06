import type { Customer } from '@/api/contract'
import { useCustomerPicker } from '@/api/hooks/use-customer-picker'
import { useCustomers } from '@/api/hooks/use-customers'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { containsVi } from '@/lib/text'
import { useCartStore } from '@/stores/cart-store'
import type { ComposerMenuItem } from './composer-trigger'
import { useDrugSearchMentions } from './use-drug-search-mentions'

const MAX_CUSTOMER_MATCHES = 5

const customerItem = (c: Customer, group: string): ComposerMenuItem => ({
  key: `customer-${c.id}`,
  group,
  label: c.name,
  hint: c.phone || c.code,
  insert: `@${c.name}`,
  mention: { type: 'customer', id: c.id, label: c.name },
})

/** `mock`: bản mẫu, có cả khách hàng. `real`: trợ lý thật, chỉ thuốc. */
export type ComposerMode = 'mock' | 'real'

/**
 * Mục cho `@`: thuốc trong giỏ; gõ chữ thì tìm thêm (chế độ thật: thuốc trong danh mục,
 * bản mẫu: khách của hoá đơn đang mở và danh sách khách).
 */
export function useMentionItems(query: string | null, mode: ComposerMode): ComposerMenuItem[] {
  const lines = useCartStore((s) => s.lines)
  const customerId = useCartStore((s) => s.customerId)
  const { drugById, unitName } = useDrugCatalog()
  const { data: customers } = useCustomers()
  const term = query?.trim() ?? ''
  const { matches } = useCustomerPicker(term)
  const searched = useDrugSearchMentions(
    mode === 'real' && query !== null ? term : '',
    lines.map((l) => l.drugId)
  )
  if (query === null) return []

  const fits = (text: string) => !query || containsVi(text, query)

  const drugs = [...new Set(lines.map((l) => l.drugId))].flatMap((drugId): ComposerMenuItem[] => {
    const drug = drugById.get(drugId)
    if (!drug || !fits(drug.name)) return []
    const quantity = lines.filter((l) => l.drugId === drugId).map((l) => `${l.qty} ${unitName(l.unitId)}`)
    return [{
      key: `drug-${drugId}`,
      group: 'Thuốc trong giỏ',
      label: drug.name,
      hint: quantity.join(' + '),
      insert: `@${drug.name}`,
      mention: { type: 'drug', id: drugId, label: drug.name },
    }]
  })

  if (mode === 'real') return [...drugs, ...searched]

  const current = (customers ?? []).find((c) => c.id === customerId)
  const own = current && fits(`${current.code} ${current.name} ${current.phone ?? ''}`)
    ? [customerItem(current, 'Khách của hoá đơn')]
    : []
  const found = term
    ? matches
        .filter((c) => c.id !== current?.id)
        .slice(0, MAX_CUSTOMER_MATCHES)
        .map((c) => customerItem(c, 'Khách hàng'))
    : []

  return [...drugs, ...own, ...found]
}
