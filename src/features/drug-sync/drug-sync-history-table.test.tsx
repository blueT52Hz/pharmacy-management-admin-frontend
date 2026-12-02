import { renderEditorPage } from '@/test-utils/render-editor-page'
import { describe, expect, it, vi } from 'vitest'
import type { DrugSyncRun } from '@/api/hooks/use-drug-sync'
import { RunRowsTable } from './index'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: ({
    to,
    children,
    onClick,
    ...rest
  }: React.ComponentProps<'a'> & { to: string }) => (
    <a
      href={to}
      {...rest}
      onClick={(e) => {
        onClick?.(e)
        e.preventDefault() // test không điều hướng thật
      }}
    >
      {children}
    </a>
  ),
}))

const LONG_ERROR =
  'Chưa có tài khoản chuỗi CSDL Dược: kết nối tài khoản ở màn Kết nối CSDL Dược trước khi đồng bộ (nội dung dài, phải hiện đủ)'

const base = {
  force: false,
  total: 0,
  pagesTotal: 0,
  pagesDone: 0,
  inserted: 0,
  updated: 0,
  unchanged: 0,
  promoted: 0,
  conflicts: 0,
  deactivated: 0,
  duplicates: 0,
  warnings: [],
  createdAt: '2026-12-02T00:36:00.000Z',
  unitsLinked: 0,
  unitsCreated: 0,
  conflictsNew: 0,
  conflictsCarried: 0,
  conflictsAutoClosed: 0,
  pendingConflicts: 0,
  children: [],
} as const

const run = (over: Partial<DrugSyncRun>): DrugSyncRun =>
  ({
    ...base,
    id: 'r',
    kind: 'INCREMENTAL',
    status: 'SUCCEEDED',
    ...over,
  }) as DrugSyncRun

const rows: DrugSyncRun[] = [
  run({ id: 'f-units', kind: 'UNITS', status: 'FAILED', error: LONG_ERROR }),
  run({
    id: 'f-drugs',
    kind: 'FULL',
    status: 'FAILED',
    error: 'CSDL Dược từ chối đăng nhập',
  }),
  run({ id: 'ok', kind: 'UNITS', status: 'SUCCEEDED' }),
  run({
    id: 'paused',
    status: 'PAUSED',
    error: 'Mất kết nối CSDL Dược nên đợt đã tự tạm dừng',
  }),
]

describe('Lịch sử đồng bộ: cột Trạng thái và Lỗi tách riêng', () => {
  it('có cột Lỗi riêng, hiện đầy đủ nội dung lỗi (không cắt dòng)', async () => {
    const s = await renderEditorPage(
      <RunRowsTable
        rows={rows}
        isLoading={false}
        emptyText='trống'
        onSelectRun={() => {}}
      />,
      'u0'
    )
    await expect
      .element(s.getByText('Lỗi', { exact: true }))
      .toBeInTheDocument()
    await expect
      .element(s.getByText('Trạng thái', { exact: true }))
      .toBeInTheDocument()
    await expect.element(s.getByText(LONG_ERROR)).toBeInTheDocument()
    const clamp = getComputedStyle(
      s.getByText(LONG_ERROR).element()
    ).webkitLineClamp
    expect(clamp === 'none' || clamp === '' || clamp === undefined).toBe(true)
    await expect
      .element(s.getByText('Mất kết nối CSDL Dược nên đợt đã tự tạm dừng'))
      .toBeInTheDocument()
  })

  it('đợt thất bại (thuốc và đơn vị tính) có nút tới Cài đặt tài khoản; đợt khác thì không', async () => {
    const s = await renderEditorPage(
      <RunRowsTable
        rows={rows}
        isLoading={false}
        emptyText='trống'
        onSelectRun={() => {}}
      />,
      'u0'
    )
    const links = s.getByRole('link', { name: 'Cài đặt tài khoản' })
    expect(links.elements()).toHaveLength(2)
    await expect.element(links.first()).toHaveAttribute('href', '/settings/dqg')
  })

  it('bấm nút không mở chi tiết đợt', async () => {
    const onSelect = vi.fn()
    const s = await renderEditorPage(
      <RunRowsTable
        rows={[rows[0]]}
        isLoading={false}
        emptyText='trống'
        onSelectRun={onSelect}
      />,
      'u0'
    )
    s.getByRole('link', { name: 'Cài đặt tài khoản' })
      .element()
      .dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true })
      )
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('người không có quyền sửa tài khoản (dqg:connect) không thấy nút', async () => {
    const s = await renderEditorPage(
      <RunRowsTable
        rows={rows}
        isLoading={false}
        emptyText='trống'
        onSelectRun={() => {}}
      />,
      'u3'
    )
    await expect.element(s.getByText(LONG_ERROR)).toBeInTheDocument()
    expect(
      s.getByRole('link', { name: 'Cài đặt tài khoản' }).query()
    ).toBeNull()
  })
})
