import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { PriceCellInput } from './price-cell-input'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

const box = () => page.getByRole('textbox', { name: 'Giá' })

describe('PriceCellInput — giá chung', () => {
  it('hiện giá có dấu chấm nghìn', async () => {
    await render(<PriceCellInput value={1350000} onCommit={vi.fn()} />)
    await expect.element(box()).toHaveValue('1.350.000')
  })

  it('đang gõ vẫn hiện dấu chấm nghìn (180.000), lưu đúng số 180000', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined)
    await render(<PriceCellInput value={1000} onCommit={onCommit} />)
    await userEvent.click(box())
    await userEvent.keyboard('{Control>}a{/Control}180000')
    await expect.element(box()).toHaveValue('180.000')
    await userEvent.keyboard('{Enter}')
    expect(onCommit).toHaveBeenCalledWith(180000)
  })

  it('giới hạn 10 chữ số', async () => {
    await render(<PriceCellInput value={1000} onCommit={vi.fn()} />)
    await userEvent.click(box())
    await userEvent.keyboard('{Control>}a{/Control}123456789012')
    await expect.element(box()).toHaveValue('1.234.567.890')
  })

  it('gõ 0 rồi Enter → không commit, toast lỗi, hiện lại giá cũ', async () => {
    toast.error.mockClear()
    const onCommit = vi.fn().mockResolvedValue(undefined)
    await render(<PriceCellInput value={1350} onCommit={onCommit} />)
    await userEvent.click(box())
    await userEvent.keyboard('{Control>}a{/Control}0{Enter}')
    expect(onCommit).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith('Giá tối thiểu là 1 đồng')
    await expect.element(box()).toHaveValue('1.350')
  })

  it('gõ 1 → commit 1', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined)
    await render(<PriceCellInput value={1350} onCommit={onCommit} />)
    await userEvent.click(box())
    await userEvent.keyboard('{Control>}a{/Control}1{Enter}')
    expect(onCommit).toHaveBeenCalledWith(1)
  })

  it('xoá trắng rồi Enter, hoặc Esc → không commit', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined)
    await render(<PriceCellInput value={1350} onCommit={onCommit} />)
    await userEvent.click(box())
    await userEvent.keyboard('{Control>}a{/Control}{Backspace}{Enter}')
    await userEvent.click(box())
    await userEvent.keyboard('{Control>}a{/Control}999{Escape}')
    expect(onCommit).not.toHaveBeenCalled()
    await expect.element(box()).toHaveValue('1.350')
  })

  it('giá không đổi → không commit', async () => {
    const onCommit = vi.fn()
    await render(<PriceCellInput value={1350} onCommit={onCommit} />)
    await userEvent.click(box())
    await userEvent.keyboard('{Enter}')
    expect(onCommit).not.toHaveBeenCalled()
  })
})
