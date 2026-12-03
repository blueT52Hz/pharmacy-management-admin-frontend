import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import type { DqgMappingRow } from '@/api/contract'
import { changedUnitPayload, initialUnitMap } from './dqg-mapping-units'
import { DqgUnitMappingTable } from './dqg-unit-mapping-table'

const units: DqgMappingRow['units'] = [
  {
    unitId: 'u-box',
    unitName: 'Hộp',
    factor: 100,
    nationalUnitId: 'N-HOP',
    inherited: true,
  },
  {
    unitId: 'u-blister',
    unitName: 'Vỉ',
    factor: 10,
    nationalUnitId: null,
    inherited: false,
  },
  {
    unitId: 'u-pill',
    unitName: 'Viên',
    factor: 1,
    nationalUnitId: 'N-VIEN',
    inherited: false,
  },
]

describe('payload ghép đơn vị', () => {
  it('không đổi gì thì không gửi đơn vị nào', () => {
    expect(changedUnitPayload(units, initialUnitMap(units))).toEqual([])
  })

  it('chỉ đổi đơn vị cơ bản thì payload chỉ có đơn vị đó (không gửi mã kế thừa)', () => {
    const cur = { ...initialUnitMap(units), 'u-pill': 'N-VIEN2' }
    expect(changedUnitPayload(units, cur)).toEqual([
      { unitId: 'u-pill', nationalUnitId: 'N-VIEN2' },
    ])
  })

  it('chọn mã cho đơn vị chưa ghép thì gửi; đổi mã kế thừa cũng gửi', () => {
    const cur = {
      ...initialUnitMap(units),
      'u-blister': 'N-VI',
      'u-box': 'N-KHAC',
    }
    expect(changedUnitPayload(units, cur)).toEqual([
      { unitId: 'u-box', nationalUnitId: 'N-KHAC' },
      { unitId: 'u-blister', nationalUnitId: 'N-VI' },
    ])
  })
})

describe('bảng ghép đơn vị', () => {
  it('đơn vị kế thừa chưa đổi hiện ghi chú theo danh mục Đơn vị tính', async () => {
    const s = await render(
      <QueryClientProvider client={new QueryClient()}>
        <DqgUnitMappingTable
          units={units}
          value={initialUnitMap(units)}
          onChange={() => {}}
        />
      </QueryClientProvider>
    )
    await expect
      .element(s.getByText('theo danh mục Đơn vị tính'))
      .toBeInTheDocument()
    expect(s.getByText('theo danh mục Đơn vị tính').elements()).toHaveLength(1)
  })

  it('đã đổi mã kế thừa thì ghi chú biến mất', async () => {
    const s = await render(
      <QueryClientProvider client={new QueryClient()}>
        <DqgUnitMappingTable
          units={units}
          value={{ ...initialUnitMap(units), 'u-box': 'N-KHAC' }}
          onChange={() => {}}
        />
      </QueryClientProvider>
    )
    expect(s.getByText('theo danh mục Đơn vị tính').elements()).toHaveLength(0)
  })
})
