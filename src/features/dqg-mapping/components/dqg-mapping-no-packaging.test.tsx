import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from 'vitest-browser-react'
import type { DqgMappingRow } from '@/api/contract'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { dqgMappingColumns } from './dqg-mapping-columns'
import { DqgMappingSheet } from './dqg-mapping-sheet'

vi.mock('@/api/hooks/use-dqg', async (orig) => ({
  ...(await orig<typeof import('@/api/hooks/use-dqg')>()),
  useDqgSuggestions: () => ({ data: [], isLoading: false }),
  useSaveDqgMapping: () => ({ mutate: vi.fn(), isPending: false }),
  useSyncMasterData: () => ({ mutate: vi.fn(), isPending: false }),
}))

const wrap = (ui: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
)

const row = (extra: Partial<DqgMappingRow> = {}) =>
  ({
    drugId: 'd1',
    drugCode: 'TEST-DV-03',
    drugName: 'Faslodex',
    genericName: 'fulvestrant',
    strength: '250mg',
    registrationNumber: 'VN-1',
    nationalDrugId: 'N1',
    isFullyMapped: false,
    mappingProblem: 'NO_PACKAGING',
    units: [],
    ...extra,
  }) as unknown as DqgMappingRow

/** Lấy phần tử nút từ cell cột cuối (actions). */
const actionCell = (r: DqgMappingRow, canEdit = true) => {
  const col = dqgMappingColumns(() => {}, canEdit).find((c) => c.id === 'actions')!
  return (col.cell as (ctx: { row: { original: DqgMappingRow } }) => React.ReactNode)({
    row: { original: r },
  })
}

describe('dòng NO_PACKAGING', () => {
  it('canEdit + NO_PACKAGING: nút "Chi tiết" dạng outline', async () => {
    const s = await render(<>{actionCell(row())}</>)
    const btn = s.getByRole('button', { name: 'Chi tiết' })
    await expect.element(btn).toBeInTheDocument()
    const outline = cn(buttonVariants({ variant: 'outline', size: 'sm' }))
    expect(btn.element().className).toBe(outline)
  })

  it('canEdit=false: nút "Xem"', async () => {
    const s = await render(<>{actionCell(row(), false)}</>)
    await expect.element(s.getByRole('button', { name: 'Xem' })).toBeInTheDocument()
  })

  it('sheet NO_PACKAGING + canEdit vẫn có nút "Lưu ghép mã"', async () => {
    const s = await render(wrap(<DqgMappingSheet row={row()} canEdit onOpenChange={() => {}} />))
    await expect.element(s.getByRole('button', { name: 'Lưu ghép mã' })).toBeInTheDocument()
  })

  it('dòng thường chưa ghép vẫn là "Ghép mã"', async () => {
    const s = await render(<>{actionCell(row({ mappingProblem: 'MISSING_UNIT_CODE' }))}</>)
    await expect.element(s.getByRole('button', { name: 'Ghép mã' })).toBeInTheDocument()
  })

  it('sheet hiện thông báo chưa có quy cách đóng gói', async () => {
    const s = await render(wrap(<DqgMappingSheet row={row()} canEdit onOpenChange={() => {}} />))
    await expect.element(s.getByText(/chưa có quy cách đóng gói cho thuốc này/)).toBeInTheDocument()
  })

  it('sheet dòng khác không có thông báo', async () => {
    const s = await render(
      wrap(<DqgMappingSheet row={row({ mappingProblem: 'MISSING_UNIT_CODE' })} canEdit onOpenChange={() => {}} />)
    )
    await expect.element(s.getByText(/chưa có quy cách đóng gói cho thuốc này/)).not.toBeInTheDocument()
  })
})
