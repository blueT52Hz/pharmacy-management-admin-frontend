import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { Toaster } from '@/components/ui/sonner'
import { ExcelButton, ExcelEmptyBlock, ImportResultDialog } from './doc-excel-import-ui'
import { DocLineLimitNote } from './doc-line-limit-note'
import { useExcelFileImport } from './use-excel-file-import'

const noop = () => {}

describe('trạng thái đang xử lý', () => {
  it('ExcelButton busy: nút khoá + chữ "Đang xử lý file…" + icon xoay', async () => {
    const s = await render(<ExcelButton open={noop} busy />)
    const btn = s.getByRole('button')
    await expect.element(btn).toBeDisabled()
    await expect.element(btn).toHaveAttribute('aria-busy', 'true')
    await expect.element(s.getByRole('status')).toHaveTextContent('Đang xử lý file…')
    await expect.element(btn).toHaveTextContent('Đang xử lý file…')
    expect(document.querySelector('svg.animate-spin')).not.toBeNull()
  })
  it('ExcelButton rảnh: nút icon bấm được, không spinner', async () => {
    const open = vi.fn()
    const s = await render(<ExcelButton open={open} busy={false} />)
    await s.getByRole('button', { name: 'Thêm hàng từ file Excel' }).click()
    expect(open).toHaveBeenCalled()
    expect(document.querySelector('svg.animate-spin')).toBeNull()
  })
  it('ExcelEmptyBlock busy: nút khoá, chữ "Đang xử lý file…", spinner; có ghi chú trần 200 dòng', async () => {
    const s = await render(<ExcelEmptyBlock open={noop} busy onTemplate={noop} hint='gợi ý' />)
    await expect.element(s.getByRole('button', { name: 'Đang xử lý file…' })).toBeDisabled()
    expect(document.querySelector('svg.animate-spin')).not.toBeNull()
    expect(document.body.textContent).toContain('Mỗi phiếu tối đa 200 dòng')
  })
  it('hộp kết quả có hướng dẫn trần 200 dòng', async () => {
    await render(<ImportResultDialog result={{ fileName: 'a.xlsx', imported: 1, errors: [] }} onClose={noop} onTemplate={noop} />)
    expect(document.body.textContent).toContain('Mỗi phiếu tối đa 200 dòng')
  })
})

function Host({ run }: { run: (f: File) => Promise<undefined> }) {
  const x = useExcelFileImport(run, noop)
  return <div><span>{x.busy ? 'BUSY' : 'IDLE'}</span><button onClick={x.open}>mo</button>{x.element}</div>
}
const pickFile = (name: string) => {
  const input = document.querySelector<HTMLInputElement>('input[type=file]')!
  const dt = new DataTransfer()
  dt.items.add(new File(['x'], name))
  input.files = dt.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('useExcelFileImport', () => {
  it('busy bật ngay khi chọn file (trước khi run xong), tắt khi xong; chọn file lần 2 khi đang bận bị chặn', async () => {
    let release: () => void = noop
    const run = vi.fn(() => new Promise<undefined>((res) => { release = () => res(undefined) }))
    const s = await render(<Host run={run} />)
    await expect.element(s.getByText('IDLE')).toBeVisible()
    pickFile('a.xlsx')
    await expect.element(s.getByText('BUSY')).toBeVisible()
    expect(document.querySelector<HTMLInputElement>('input[type=file]')!.disabled).toBe(true)
    pickFile('b.xlsx')
    expect(run).toHaveBeenCalledTimes(1)
    release()
    await expect.element(s.getByText('IDLE')).toBeVisible()
  })
  it('run ném lỗi → busy tắt + toast message của lỗi', async () => {
    const s = await render(<><Toaster /><Host run={async () => { throw new Error('Phiếu tối đa 200 dòng (lô).') }} /></>)
    pickFile('a.xlsx')
    await expect.element(s.getByText('Phiếu tối đa 200 dòng (lô).')).toBeVisible()
    await expect.element(s.getByText('IDLE')).toBeVisible()
  })
})

describe('DocLineLimitNote', () => {
  it('hiện X/200; màu theo ngưỡng 180 và 200', async () => {
    const s = await render(<DocLineLimitNote count={12} />)
    const el = s.getByTestId('doc-line-limit-note')
    await expect.element(el).toHaveTextContent('Mỗi phiếu tối đa 200 dòng (mỗi lô là 1 dòng). Hiện có 12/200.')
    expect(el.element().className).toContain('text-muted-foreground')
    await s.rerender(<DocLineLimitNote count={180} />)
    expect(el.element().className).toContain('text-amber')
    await s.rerender(<DocLineLimitNote count={200} />)
    expect(el.element().className).toContain('text-destructive')
  })
})
