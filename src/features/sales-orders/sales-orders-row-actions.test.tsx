import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { SalesOrderDetail } from '@/api/contract'
import { DataTableRowActions } from './components/data-table-row-actions'
import { SalesOrderCodeLink } from './components/sales-order-code-link'
import { rowMenuItems } from './row-menu-items'

const ctx = vi.hoisted(() => ({ setOpen: vi.fn(), setCurrentRow: vi.fn() }))
vi.mock('./components/sales-orders-provider', () => ({
  useSalesOrdersContext: () => ctx,
}))
vi.mock('@/hooks/use-can', () => ({
  useCan: () => true,
  useCanAccessAllBranches: () => true,
}))
vi.mock('./order-ownership', () => ({ useCanHandleOrder: () => () => true }))

const order = (status: string) =>
  ({
    id: 'o1',
    code: 'HD000001',
    status,
    soldAt: new Date().toISOString(),
    lines: [],
  }) as unknown as SalesOrderDetail
const rowOf = (status: string) => ({ original: order(status) }) as never

beforeEach(() => vi.clearAllMocks())

describe('Hoá đơn bán — nút xem chi tiết', () => {
  it('bấm nút Eye mở view', async () => {
    const screen = await render(<DataTableRowActions row={rowOf('completed')} />)
    await userEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }))
    expect(ctx.setCurrentRow).toHaveBeenCalledWith(expect.objectContaining({ code: 'HD000001' }))
    expect(ctx.setOpen).toHaveBeenCalledWith('view')
  })

  it('bấm mã hoá đơn mở view', async () => {
    const screen = await render(<SalesOrderCodeLink order={order('completed')} />)
    await userEvent.click(screen.getByRole('button', { name: 'HD000001' }))
    expect(ctx.setOpen).toHaveBeenCalledWith('view')
  })

  it('đơn đã huỷ không có nút "..."', async () => {
    const screen = await render(<DataTableRowActions row={rowOf('voided')} />)
    await expect.element(screen.getByRole('button', { name: 'Xem chi tiết' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Mở menu' }).elements()).toHaveLength(0)
  })

  it('đơn hoàn tất: nút thùng rác mở ngay hộp huỷ, không có "..."', async () => {
    const screen = await render(<DataTableRowActions row={rowOf('completed')} />)
    expect(screen.getByRole('button', { name: 'Mở menu' }).elements()).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ hoá đơn' }))
    expect(ctx.setOpen).toHaveBeenCalledWith('void')
  })

  it('đơn nháp vẫn có menu "..."', async () => {
    const screen = await render(<DataTableRowActions row={rowOf('draft')} />)
    await expect.element(screen.getByRole('button', { name: 'Mở menu' })).toBeVisible()
  })
})

describe('rowMenuItems', () => {
  const base = { canSell: true, canCancel: true, mine: true, voidState: 'allowed' as const }
  it('voided: không mục nào', () => {
    expect(rowMenuItems({ ...base, status: 'voided' }).any).toBe(false)
  })
  it('draft: hoàn tất + huỷ, không huỷ hoá đơn', () => {
    expect(rowMenuItems({ ...base, status: 'draft' })).toMatchObject({ complete: true, cancel: true, voidItem: false })
  })
  it('completed too-old (mục disabled) vẫn có "..."', () => {
    expect(rowMenuItems({ ...base, status: 'completed', voidState: 'too-old' })).toMatchObject({ voidItem: true, any: true })
  })
  it('completed không quyền void: rỗng', () => {
    expect(rowMenuItems({ ...base, status: 'completed', voidState: 'hidden' }).any).toBe(false)
  })
})
