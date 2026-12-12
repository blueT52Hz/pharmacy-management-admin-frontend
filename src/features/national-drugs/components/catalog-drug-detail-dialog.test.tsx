import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { beCatalogDrugDetailSchema } from '@/api/hooks/use-catalog-drugs-be'
import { LEAFLET_FIELD_LABELS } from '../catalog-drug-detail-view'
import {
  CatalogDrugDetailBody,
  CatalogDrugDetailDialog,
} from './catalog-drug-detail-dialog'

const hook = vi.hoisted(() => ({ result: {} as Record<string, unknown> }))
vi.mock('@/api/hooks/use-catalog-drugs-be', async (orig) => ({
  ...(await orig<typeof import('@/api/hooks/use-catalog-drugs-be')>()),
  useCatalogDrugDetail: () => hook.result,
}))

const base = {
  id: 'd1',
  code: 'VD-1',
  name: 'Paracetamol 500',
  isPrescription: true,
  specialControlType: 1,
  source: 'DQG',
  status: 'ACTIVE',
}
const parse = (over: object) =>
  beCatalogDrugDetailSchema.parse({ ...base, ...over })
const allFields = Object.fromEntries(
  Object.keys(LEAFLET_FIELD_LABELS).map((k) => [k, `giá trị ${k}`])
)

describe('CatalogDrugDetailBody', () => {
  it('có HDSD đủ trường, đơn vị và hàng hoá', async () => {
    const drug = parse({
      leafletLevel: 'EXTRACTED',
      leaflet: {
        version: 3,
        attachedAt: '2026-11-20T02:00:00Z',
        fields: { ...allFields, dosage: 'dòng 1\ndòng 2' },
      },
      units: [
        { position: 2, code: 'HOP', name: 'Hộp', gtin: '893' },
        { position: 1, code: 'VIEN', name: 'Viên', gtin: null },
      ],
      products: [
        {
          id: 'p1',
          code: 'SP001',
          name: 'Para hộp',
          packagingSpec: null,
          status: 'ACTIVE',
        },
      ],
    })
    const s = await render(<CatalogDrugDetailBody drug={drug} />)
    await expect
      .element(s.getByText('Phiên bản 3 · gắn ngày 20/11/2026'))
      .toBeInTheDocument()
    await expect
      .element(s.getByText('Liều dùng và cách dùng'))
      .toBeInTheDocument()
    await expect.element(s.getByText('giá trị shelfLife')).toBeInTheDocument()
    await expect.element(s.getByText('Đã trích trường')).toBeInTheDocument()
    await expect.element(s.getByText('SP001')).toBeInTheDocument()
    await expect.element(s.getByText('Có', { exact: true })).toBeInTheDocument()
    const rows = s.getByRole('row').elements()
    expect(rows[1].textContent).toContain('Viên') // sắp theo thứ tự
  })

  it('có version nhưng trường null → 12 dấu "-"', async () => {
    const fields = Object.fromEntries(
      Object.keys(LEAFLET_FIELD_LABELS).map((k) => [k, null])
    )
    const s = await render(
      <CatalogDrugDetailBody
        drug={parse({
          leafletLevel: 'EXTRACTED',
          leaflet: { version: 1, attachedAt: null, fields },
        })}
      />
    )
    await expect
      .element(s.getByText('Phiên bản 1', { exact: true }))
      .toBeInTheDocument()
    const dds = [...s.container.querySelectorAll('dd')].filter(
      (d) => d.textContent === '-'
    )
    expect(dds.length).toBeGreaterThanOrEqual(12)
  })

  it('chưa có HDSD / đã gắn nhưng chưa trích; ĐVT và hàng hoá rỗng', async () => {
    const none = await render(
      <CatalogDrugDetailBody drug={parse({ leafletLevel: 'NONE' })} />
    )
    await expect
      .element(none.getByText('Thuốc này chưa có tờ HDSD được gắn'))
      .toBeInTheDocument()
    await expect
      .element(none.getByText('Chưa có đơn vị tính'))
      .toBeInTheDocument()
    await expect.element(none.getByText('Chưa có hàng hoá')).toBeInTheDocument()
    await none.unmount()
    const att = await render(
      <CatalogDrugDetailBody drug={parse({ leafletLevel: 'ATTACHED' })} />
    )
    await expect
      .element(att.getByText('Đã gắn HDSD nhưng chưa trích trường'))
      .toBeInTheDocument()
  })
})

describe('CatalogDrugDetailDialog', () => {
  it('đang tải → skeleton; lỗi → thông báo + thử lại', async () => {
    hook.result = { isLoading: true }
    await render(<CatalogDrugDetailDialog drugId='d1' onClose={() => {}} />)
    await expect.element(page.getByRole('status')).toBeInTheDocument()
  })
  it('lỗi gọi refetch khi bấm Thử lại', async () => {
    const refetch = vi.fn()
    hook.result = { isError: true, error: new Error('x'), refetch }
    await render(<CatalogDrugDetailDialog drugId='d1' onClose={() => {}} />)
    await userEvent.click(page.getByRole('button', { name: /Thử lại/ }))
    expect(refetch).toHaveBeenCalled()
  })
  it('Esc đóng ngăn', async () => {
    hook.result = { data: parse({}) }
    const onClose = vi.fn()
    await render(<CatalogDrugDetailDialog drugId='d1' onClose={onClose} />)
    await expect.element(page.getByText('Thông tin chung')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})
