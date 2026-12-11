import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// `@/api/client` và auth-store đã được test-setup (MSW handlers) nạp trước file test nên `vi.mock` không có tác dụng
// ở browser mode: giả lập bằng spyOn lên instance `api` và set session trên store thật.
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { fetchBranchProductSearch, useBranchProductSearch } from './use-branch-product-search'

const hit = {
  id: 'p1', code: 'SP1', name: 'Nobi', barcode: null, registrationNumber: '893100127126', image: '/uploads/a.jpg',
  type: 'DRUG', status: 'ACTIVE', unit: { id: 'u', code: 'VIEN', name: 'Viên' }, qtyOnHand: 5, hasLot: true,
  lastPurchaseCost: null, avgCost: null,
}
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
)

const get = vi.spyOn(api, 'get')

describe('useBranchProductSearch', () => {
  beforeEach(() => {
    get.mockReset()
    useAuthStore.setState((s) => ({ auth: { ...s.auth, session: { user: {} } as never } }))
  })
  afterEach(() => {
    get.mockReset()
    useAuthStore.setState((s) => ({ auth: { ...s.auth, session: null } }))
  })

  it('gọi API với scope/q/branchId/limit và parse response', async () => {
    get.mockResolvedValueOnce({ data: { hits: [hit], limit: 20, hasMore: false, branchId: 'b1', scope: 'chain' } })
    const { result } = await renderHook(() => useBranchProductSearch({ branchId: 'b1', scope: 'chain', q: 'n' }), { wrapper })
    await vi.waitFor(() => expect(result.current.data?.hits).toHaveLength(1))
    expect(get).toHaveBeenCalledWith('/stock/branch-products/search', { params: { scope: 'chain', q: 'n', branchId: 'b1', limit: 20 } })
    expect(result.current.data?.hits[0]).toMatchObject({ barcode: '', registrationNumber: '893100127126', lastPurchaseCost: null })
  })

  it('response sai dạng → ném lỗi (không thành danh sách rỗng)', async () => {
    get.mockResolvedValueOnce({ data: { hits: [{ id: 1 }] } })
    await expect(fetchBranchProductSearch({ scope: 'chain', q: 'x' })).rejects.toThrow()
  })

  it('lỗi mạng → isError', async () => {
    get.mockRejectedValueOnce(new Error('boom'))
    const { result } = await renderHook(() => useBranchProductSearch({ branchId: null, scope: 'branch-in-stock', q: 'n' }), { wrapper })
    await vi.waitFor(() => expect(result.current.isError).toBe(true))
  })

  it('enabled=false → không gọi API', async () => {
    get.mockClear()
    await renderHook(() => useBranchProductSearch({ scope: 'chain', q: '', enabled: false }), { wrapper })
    expect(get).not.toHaveBeenCalled()
  })
})
