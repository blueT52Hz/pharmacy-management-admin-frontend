import { toLookupPhoneParam } from '@/api/adapters/be-health-record-adapter'
import type { Customer } from '@/api/contract'
import { usePickedCustomers } from '@/api/hooks/customer-picked-cache'
import { useCustomerPicker } from '@/api/hooks/use-customer-picker'
import { useCustomers } from '@/api/hooks/use-customers'
import { useHealthRecordsEnabled } from '@/api/hooks/use-health-records'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { containsVi } from '@/lib/text'
import { useCartStore } from '@/stores/cart-store'
import type { ComposerMenuItem } from './composer-trigger'
import { useDrugSearchMentions } from './use-drug-search-mentions'

const MAX_CUSTOMER_MATCHES = 5

/**
 * `lookupPhone`: SĐT gõ trọn ở quầy, chỉ có khi khách chọn qua tra cứu và chưa liên kết chi nhánh (BE cần để cho
 * xem hồ sơ). Mã khách (`code`) là thứ duy nhất của khách được phép hiện trong câu hỏi gửi AI.
 */
const customerItem = (c: Customer, group: string, lookupPhone?: string): ComposerMenuItem => ({
  key: `customer-${c.id}`,
  group,
  label: c.name,
  hint: c.phone || c.code,
  insert: `@${c.name}`,
  mention: { type: 'customer', id: c.id, label: c.name, code: c.code, lookupPhone },
})

/** `mock`: bản mẫu, có cả khách hàng. `real`: trợ lý thật, thuốc và khách của hoá đơn đang mở (nếu được xem bệnh sử). */
export type ComposerMode = 'mock' | 'real'

/**
 * Mục cho `@`: thuốc trong giỏ; gõ chữ thì tìm thêm (chế độ thật: thuốc trong danh mục và khách của hoá đơn đang mở,
 * bản mẫu: khách của hoá đơn đang mở và danh sách khách).
 */
export function useMentionItems(query: string | null, mode: ComposerMode): ComposerMenuItem[] {
  const lines = useCartStore((s) => s.lines)
  const customerId = useCartStore((s) => s.customerId)
  const { drugById, unitName } = useDrugCatalog()
  const { data: customers } = useCustomers()
  const picked = usePickedCustomers().data.find((c) => c.id === customerId)
  const healthEnabled = useHealthRecordsEnabled()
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

  const current = (customers ?? []).find((c) => c.id === customerId)
  const lookupPhone = picked?.lookedUpUnlinked ? toLookupPhoneParam(picked.phone).lookupPhone : undefined
  const own = current && fits(`${current.code} ${current.name} ${current.phone ?? ''}`)
    ? [customerItem(current, 'Khách của hoá đơn', mode === 'real' ? lookupPhone : undefined)]
    : []

  // Chế độ thật: chỉ khách của hoá đơn đang mở, và chỉ khi người dùng được xem bệnh sử (BE kiểm lại mỗi lượt).
  if (mode === 'real') return [...drugs, ...(healthEnabled ? own : []), ...searched]
  const found = term
    ? matches
        .filter((c) => c.id !== current?.id)
        .slice(0, MAX_CUSTOMER_MATCHES)
        .map((c) => customerItem(c, 'Khách hàng'))
    : []

  return [...drugs, ...own, ...found]
}
