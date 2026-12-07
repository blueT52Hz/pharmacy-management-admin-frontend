import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import type { DqgTransaction } from '@/api/contract'
import { DqgTxTimeline } from './dqg-tx-timeline'

const tx = (status: DqgTransaction['status']) => ({ status, lastCheckedAt: null, sentAt: null, warnings: [] }) as unknown as DqgTransaction

describe('DqgTxTimeline', () => {
  it('ngoài phạm vi liên thông: chỉ một dòng, không có các bước gửi / tiếp nhận / xử lý', async () => {
    const s = await render(<DqgTxTimeline tx={tx('skipped')} />)
    await expect.element(s.getByText(/nằm ngoài phạm vi liên thông/)).toBeInTheDocument()
    for (const label of ['Chưa gửi', 'Đang chờ gửi', 'Đã tiếp nhận', 'Đang xử lý']) {
      expect(s.getByText(label).query()).toBeNull()
    }
  })

  it('ngoài phạm vi: một câu chung, không phụ thuộc số cảnh báo', async () => {
    const msg = /Không có dòng nào của phiếu gửi được lên CSDL Dược nên nằm ngoài phạm vi liên thông/
    const a = await render(<DqgTxTimeline tx={{ ...tx('skipped'), warnings: ['a', 'b'] } as DqgTransaction} />)
    await expect.element(a.getByText(msg)).toBeInTheDocument()
    await a.unmount()
    const b = await render(<DqgTxTimeline tx={{ ...tx('skipped'), warnings: [] } as DqgTransaction} />)
    await expect.element(b.getByText(msg)).toBeInTheDocument()
  })

  it('chưa gửi: bước đầu ghi "Chưa gửi" (không còn "Đang chờ gửi")', async () => {
    const s = await render(<DqgTxTimeline tx={tx('not_sent')} />)
    await expect.element(s.getByText('Chưa gửi')).toBeInTheDocument()
    expect(s.getByText('Đang chờ gửi').query()).toBeNull()
    await expect.element(s.getByText('Đã tiếp nhận')).toBeInTheDocument()
  })
})
