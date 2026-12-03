import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { hasNoPackaging } from '@/api/hooks/use-catalog-drugs-be'
import { DrugFormNoPackagingWarning } from './drug-form-no-packaging-warning'

const detail = vi.hoisted(() => ({ data: undefined as unknown }))
vi.mock('@/api/hooks/use-catalog-drugs-be', async (orig) => ({
  ...(await orig<typeof import('@/api/hooks/use-catalog-drugs-be')>()),
  useCatalogDrugDetail: () => ({ data: detail.data }),
}))

describe('hasNoPackaging', () => {
  it('chỉ true khi BE báo đúng 0 quy cách', () => {
    expect(hasNoPackaging({ _count: { packagings: 0 } })).toBe(true)
    expect(hasNoPackaging({ _count: { packagings: 2 } })).toBe(false)
    expect(hasNoPackaging({ source: 'MANUAL', _count: { packagings: 0 } })).toBe(false)
    expect(hasNoPackaging({ source: 'DQG', _count: { packagings: 0 } })).toBe(true)
    expect(hasNoPackaging({})).toBe(false)
    expect(hasNoPackaging(undefined)).toBe(false)
  })
})

describe('DrugFormNoPackagingWarning', () => {
  it('thuốc không có quy cách → hiện cảnh báo', async () => {
    detail.data = { _count: { packagings: 0 } }
    const s = await render(<DrugFormNoPackagingWarning drugId='d1' />)
    await expect.element(s.getByText(/chưa có quy cách đóng gói cho thuốc này/)).toBeInTheDocument()
  })

  it('thuốc có quy cách → không hiện gì', async () => {
    detail.data = { _count: { packagings: 3 } }
    const s = await render(<DrugFormNoPackagingWarning drugId='d1' />)
    expect(s.getByText(/chưa có quy cách đóng gói/).elements()).toHaveLength(0)
  })

  it.each([
    ['thuốc MANUAL 0 quy cách', 'd1', { source: 'MANUAL', _count: { packagings: 0 } }],
    ['đang tải', 'd1', undefined],
    ['thiếu _count', 'd1', { source: 'DQG' }],
    ['chưa chọn thuốc', undefined, undefined],
  ])('%s → không hiện', async (_name, drugId, data) => {
    detail.data = data
    const s = await render(<DrugFormNoPackagingWarning drugId={drugId} />)
    expect(s.getByText(/chưa có quy cách đóng gói/).elements()).toHaveLength(0)
  })
})
