import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import type { DrugSyncRun } from '@/api/hooks/use-drug-sync'
import { RunItemsSection } from './run-items-section'

const itemsHook = vi.fn()
vi.mock('@/api/hooks/use-drug-sync', async (orig) => ({
  ...(await orig<typeof import('@/api/hooks/use-drug-sync')>()),
  useDrugSyncRunItems: (...args: unknown[]) => itemsHook(...args),
}))
vi.mock('./run-conflicts-section', () => ({
  RunConflictsSection: () => <div>CONFLICTS-SECTION</div>,
}))

const baseRun = {
  id: 'r1',
  kind: 'DRUGS',
  status: 'COMPLETED',
  conflicts: 0,
  conflictsNew: 0,
  conflictsCarried: 0,
  conflictsAutoClosed: 0,
  pendingConflicts: 0,
  unitsLinked: 0,
  unitsCreated: 0,
  itemsPurged: false,
} as unknown as DrugSyncRun

const page = (extra: Record<string, unknown> = {}) => ({
  data: { hits: [], total: 0, totalPages: 1, counts: {}, ...extra },
  isLoading: false,
  isFetching: false,
  error: null,
})

const renderSection = (run: Partial<DrugSyncRun>) =>
  render(
    <RunItemsSection
      run={{ ...baseRun, ...run } as DrugSyncRun}
      onOpenRun={() => {}}
      onRefetchRun={() => {}}
    />
  )

beforeEach(() => itemsHook.mockReset().mockReturnValue(page()))

describe('RunItemsSection — chip Xung đột (thuốc)', () => {
  it('N = 0: chip thường; N > 0: chip đỏ', async () => {
    const zero = await renderSection({})
    await expect
      .element(zero.getByRole('button', { name: /Xung đột/ }))
      .not.toHaveClass(/text-destructive/)
    await zero.unmount()
    const some = await renderSection({ conflictsNew: 2, conflictsCarried: 1 })
    const chip = some.getByRole('button', { name: /Xung đột \(3\)/ })
    await expect.element(chip).toHaveClass(/text-destructive/)
  })

  it('N không tính tự hết: chỉ tự hết → (0) không đỏ; mới/còn → đỏ', async () => {
    const auto = await renderSection({ conflictsAutoClosed: 4 })
    const chip = auto.getByRole('button', { name: /Xung đột \(0\)/ })
    await expect.element(chip).not.toHaveClass(/text-destructive/)
    await auto.unmount()
    const carried = await renderSection({
      conflictsCarried: 2,
      conflictsAutoClosed: 4,
    })
    await expect
      .element(carried.getByRole('button', { name: /Xung đột \(2\)/ }))
      .toHaveClass(/text-destructive/)
  })

  it('đợt QUEUED vẫn có chip Xung đột, bảng thuốc hiện thông báo chờ', async () => {
    const s = await renderSection({ status: 'QUEUED', conflicts: 3 })
    await expect
      .element(s.getByRole('button', { name: /Xung đột \(3\)/ }))
      .toBeInTheDocument()
    await expect.element(s.getByText(/đang chờ xử lý/)).toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: /Xung đột/ }))
    await expect.element(s.getByText('CONFLICTS-SECTION')).toBeInTheDocument()
  })

  it('đợt đang chạy: chip lấy conflicts và có tooltip đang đếm', async () => {
    const s = await renderSection({ status: 'APPLYING', conflicts: 7 })
    await expect
      .element(s.getByRole('button', { name: /Xung đột \(7\)/ }))
      .toHaveAttribute('title', expect.stringContaining('Đang đếm trong đợt'))
  })

  it('xem xung đột: truy vấn đếm limit 1 bỏ search/action, bảng giữ đúng tham số đã chọn', async () => {
    const s = await renderSection({ conflictsNew: 1 })
    await userEvent.click(s.getByRole('button', { name: /Thêm mới/ }))
    await userEvent.fill(s.getByLabelText('Tìm thuốc trong đợt'), 'abc')
    await userEvent.click(s.getByRole('button', { name: /Xung đột/ }))
    const calls = itemsHook.mock.calls.slice(-2)
    // lần gọi cuối: [bảng (tắt), đếm (bật)]
    expect(calls[0][1]).toMatchObject({
      action: 'INSERTED',
      page: 1,
      limit: 20,
    })
    expect(calls[0][2]).toMatchObject({ enabled: false })
    expect(calls[1][1]).toEqual({ page: 1, limit: 1 })
    expect(calls[1][2]).toMatchObject({ enabled: true })
    await userEvent.click(s.getByRole('button', { name: /^Tất cả/ }))
    const back = itemsHook.mock.calls.slice(-2)
    expect(back[0][1]).toMatchObject({ action: undefined, limit: 20 })
    expect(back[0][2]).toMatchObject({ enabled: true })
    expect(back[1][2]).toMatchObject({ enabled: false })
  })

  it('bấm chip hiện danh sách xung đột, bấm chip khác quay lại bảng', async () => {
    const s = await renderSection({ conflictsNew: 1 })
    expect(s.getByText('CONFLICTS-SECTION').query()).toBeNull()
    await userEvent.click(s.getByRole('button', { name: /Xung đột/ }))
    await expect.element(s.getByText('CONFLICTS-SECTION')).toBeInTheDocument()
    await expect
      .element(s.getByLabelText('Tìm thuốc trong đợt'))
      .not.toBeInTheDocument()
    await userEvent.click(s.getByRole('button', { name: /^Tất cả/ }))
    expect(s.getByText('CONFLICTS-SECTION').query()).toBeNull()
    await expect
      .element(s.getByLabelText('Tìm thuốc trong đợt'))
      .toBeInTheDocument()
  })

  it('không gửi CONFLICT làm action', async () => {
    const s = await renderSection({ conflictsNew: 1 })
    await userEvent.click(s.getByRole('button', { name: /Xung đột/ }))
    for (const call of itemsHook.mock.calls)
      expect(call[1].action).toBeUndefined()
  })

  it('đổi run (key mới) reset về Tất cả', async () => {
    const s = await renderSection({ conflictsNew: 1 })
    await userEvent.click(s.getByRole('button', { name: /Xung đột/ }))
    await s.rerender(
      <RunItemsSection
        key='items-r2'
        run={{ ...baseRun, id: 'r2' } as DrugSyncRun}
        onOpenRun={() => {}}
        onRefetchRun={() => {}}
      />
    )
    expect(s.getByText('CONFLICTS-SECTION').query()).toBeNull()
  })
})

describe('RunItemsSection — đơn vị', () => {
  const unitRun = {
    kind: 'UNITS',
    unitsLinked: 4,
    unitsCreated: 2,
  } as Partial<DrugSyncRun>

  it('3 chip mapping gửi đúng tham số và loại trừ action', async () => {
    itemsHook.mockReturnValue(
      page({
        unitMappingCounts: { LINKED: 3, CREATED: 1, UNMAPPED: 5 },
        unitMappingTracked: true,
      })
    )
    const s = await renderSection(unitRun)
    await userEvent.click(
      s.getByRole('button', { name: /Tự ghép theo tên \(3\)/ })
    )
    expect(itemsHook).toHaveBeenCalledWith(
      'r1',
      expect.objectContaining({
        mapping: 'LINKED',
        action: undefined,
        page: 1,
      }),
      expect.anything()
    )
    await userEvent.click(
      s.getByRole('button', { name: /Tự tạo đơn vị nội bộ \(1\)/ })
    )
    expect(itemsHook).toHaveBeenCalledWith(
      'r1',
      expect.objectContaining({ mapping: 'CREATED' }),
      expect.anything()
    )
    await userEvent.click(s.getByRole('button', { name: /Chưa ghép \(5\)/ }))
    expect(itemsHook).toHaveBeenCalledWith(
      'r1',
      expect.objectContaining({ mapping: 'UNMAPPED' }),
      expect.anything()
    )
    await userEvent.click(s.getByRole('button', { name: /Thêm mới/ }))
    expect(itemsHook).toHaveBeenCalledWith(
      'r1',
      expect.objectContaining({ mapping: undefined, action: 'INSERTED' }),
      expect.anything()
    )
  })

  it('tracked=false: chip lấy số từ run và hiện thông báo thay bảng', async () => {
    itemsHook.mockReturnValue(
      page({ unitMappingCounts: { UNMAPPED: 1 }, unitMappingTracked: false })
    )
    const s = await renderSection(unitRun)
    await userEvent.click(
      s.getByRole('button', { name: /Tự ghép theo tên \(4\)/ })
    )
    await expect
      .element(s.getByText(/không lưu danh sách chi tiết đơn vị tự ghép/))
      .toBeInTheDocument()
    await userEvent.click(
      s.getByRole('button', { name: /Tự tạo đơn vị nội bộ \(2\)/ })
    )
    await expect
      .element(s.getByText(/không lưu danh sách chi tiết đơn vị tự tạo/))
      .toBeInTheDocument()
  })
})

describe('RunItemsSection — bấm dòng mở chi tiết', () => {
  it('bấm dòng thuốc mở dialog', async () => {
    itemsHook.mockReturnValue(
      page({
        hits: [
          {
            id: 'i1',
            entity: 'DRUG',
            action: 'UPDATED',
            code: 'DQG1',
            changedFields: ['strength'],
            changedFieldLabels: ['Hàm lượng'],
            changes: { strength: { from: '500mg', to: '650mg' } },
            conflictCount: 0,
            drug: { id: 'd', name: 'Para', registrationNumber: 'VD-1', status: 'ACTIVE' },
          },
        ],
        total: 1,
      })
    )
    const s = await renderSection({})
    await s.getByRole('button', { name: /Xem chi tiết Para/ }).click()
    await expect.element(s.getByText('650mg')).toBeVisible()
  })
})
