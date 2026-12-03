import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import type { DrugSyncRunItem } from '@/api/hooks/use-drug-sync'
import { RunItemDetailDialog } from './run-item-detail-dialog'

const item = (extra: Partial<DrugSyncRunItem>) =>
  ({
    id: 'i1',
    entity: 'DRUG',
    action: 'UPDATED',
    code: 'DQG1',
    changedFields: [],
    changedFieldLabels: [],
    conflictCount: 0,
    changes: null,
    drug: {
      id: 'd',
      name: 'Paracetamol',
      registrationNumber: 'VD-1',
      status: 'ACTIVE',
    },
    ...extra,
  }) as DrugSyncRunItem

describe('RunItemDetailDialog', () => {
  it('hiện cũ → mới và badge xung đột', async () => {
    const s = await render(
      <RunItemDetailDialog
        onClose={() => {}}
        item={item({
          changes: {
            strength: { from: '500mg', to: '650mg' },
            name: { from: 'A', to: 'B', conflict: true },
          },
        })}
      />
    )
    await expect.element(s.getByText('Hàm lượng')).toBeVisible()
    await expect.element(s.getByText('500mg')).toBeVisible()
    await expect.element(s.getByText('650mg')).toBeVisible()
    await expect
      .element(s.getByText(/Xung đột — chưa áp, chờ duyệt/))
      .toBeVisible()
  })
  it('đợt cũ: chỉ tên cột + ghi chú', async () => {
    const s = await render(
      <RunItemDetailDialog
        onClose={() => {}}
        item={item({ changedFields: ['strength'] })}
      />
    )
    await expect.element(s.getByText('Hàm lượng')).toBeVisible()
    await expect.element(s.getByText(/chưa lưu giá trị cũ\/mới/)).toBeVisible()
  })
  it('UPDATED với changes {} → ghi chú trùng nguồn', async () => {
    const s = await render(
      <RunItemDetailDialog onClose={() => {}} item={item({ changes: {} })} />
    )
    await expect.element(s.getByText(/đã trùng nguồn/)).toBeVisible()
  })
})
