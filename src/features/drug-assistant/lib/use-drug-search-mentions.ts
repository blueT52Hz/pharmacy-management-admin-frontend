import { useBranchProductSearch } from '@/api/hooks/use-branch-product-search'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { can } from '@/lib/authz'
import { useAuthStore } from '@/stores/auth-store'
import type { ComposerMenuItem } from './composer-trigger'

const MIN_TERM_LENGTH = 2
const SEARCH_LIMIT = 8
const SEARCH_DELAY_MS = 200

/** Thuốc ngoài giỏ cho `@` chế độ thật: tìm trong cả danh mục. `term` rỗng = không tìm. */
export function useDrugSearchMentions(term: string, excludeIds: string[]): ComposerMenuItem[] {
  const session = useAuthStore((s) => s.auth.session)
  const debounced = useDebouncedValue(term, SEARCH_DELAY_MS)
  const enabled =
    term.length >= MIN_TERM_LENGTH &&
    debounced.length >= MIN_TERM_LENGTH &&
    can(session, 'stock:read') &&
    can(session, 'product:read')
  const { data } = useBranchProductSearch({ scope: 'chain', q: debounced, limit: SEARCH_LIMIT, enabled })
  if (!enabled) return []

  return (data?.hits ?? [])
    .filter((hit) => hit.type === 'DRUG' && !excludeIds.includes(hit.id))
    .map((hit) => ({
      key: `drug-search-${hit.id}`,
      group: 'Thuốc',
      label: hit.name,
      hint: `${hit.code} · tồn ${hit.qtyOnHand} ${hit.unit.name}`,
      insert: `@${hit.name}`,
      mention: { type: 'drug', id: hit.id, label: hit.name },
    }))
}
