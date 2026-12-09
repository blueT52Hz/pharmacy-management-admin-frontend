import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import { api } from '@/api/client'
import { fetchAllPriceRows, useSetGeneralPrice } from './use-price-books'

afterEach(() => vi.restoreAllMocks())

describe('useSetGeneralPrice', () => {
  it('lưu gọi PUT /price-books/general-price với {drugId, unitId, price}', async () => {
    const put = vi.spyOn(api, 'put').mockResolvedValue({ data: { ok: true } })
    const qc = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    const { result } = await renderHook(() => useSetGeneralPrice(), { wrapper })
    await result.current.mutateAsync({ drugId: 'd1', unitId: 'u1', price: 2500 })
    expect(put).toHaveBeenCalledWith(expect.stringMatching(/\/price-books?\/general-price$/), { drugId: 'd1', unitId: 'u1', price: 2500 })
  })
})

describe('fetchAllPriceRows', () => {
  it('lấy lần lượt từng trang tới đủ total, query chỉ có trường BE nhận', async () => {
    const row = (i: number) => ({ drugId: `d${i}`, unitId: 'u', code: `C${i}`, name: 'N', unitName: 'Viên', factor: 1, generalPrice: 100 })
    const get = vi.spyOn(api, 'get').mockImplementation(async (_url, cfg) => {
      const page = (cfg?.params as { page: number }).page
      return { data: { items: page === 1 ? [row(1), row(2)] : [row(3)], total: 3, page, pageSize: 2 } }
    })
    const rows = await fetchAllPriceRows({ codes: ['A'], categoryIds: ['c1'] })
    expect(rows.map((r) => r.code)).toEqual(['C1', 'C2', 'C3'])
    for (const call of get.mock.calls) {
      expect(Object.keys(call[1]!.params).sort()).toEqual(['categoryIds', 'code', 'codes', 'name', 'page', 'pageSize'])
    }
  })
})
