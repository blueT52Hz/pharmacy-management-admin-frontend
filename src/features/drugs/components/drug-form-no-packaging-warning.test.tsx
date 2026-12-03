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
})
