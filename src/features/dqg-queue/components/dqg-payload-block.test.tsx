import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

const h = vi.hoisted(() => ({ authorized: true }))
vi.mock('@/hooks/use-can', () => ({ useCanAccessAllBranches: () => h.authorized }))

import { DqgPayloadBlock } from './dqg-payload-block'

describe('DqgPayloadBlock', () => {
  beforeEach(() => {
    h.authorized = true
  })

  it('người có thẩm quyền: nút bấm được, mở ra thấy JSON', async () => {
    const s = await render(<DqgPayloadBlock payload={{ items: [{ drug_id: 'T1' }] }} />)
    await userEvent.click(s.getByRole('button', { name: 'Mở rộng JSON' }))
    await expect.element(s.getByText(/"drug_id": "T1"/)).toBeInTheDocument()
  })

  it('người có thẩm quyền, phiếu chưa có payload: lời giải thích nằm trong phần nội dung, chỉ hiện sau khi mở', async () => {
    const s = await render(<DqgPayloadBlock payload={undefined} />)
    expect(s.getByText(/Chưa có payload/).query()).toBeNull()
    await userEvent.click(s.getByRole('button', { name: 'Mở rộng JSON' }))
    await expect.element(s.getByText(/Chưa có payload/)).toBeInTheDocument()
  })

  it('vai trò khác: vẫn thấy nút nhưng bị khoá, chỉ có câu "Chỉ người có thẩm quyền…"', async () => {
    h.authorized = false
    const s = await render(<DqgPayloadBlock payload={undefined} />)
    await expect.element(s.getByRole('button', { name: 'Mở rộng JSON' })).toBeDisabled()
    await expect.element(s.getByText('Chỉ người có thẩm quyền mới xem được Payload.')).toBeInTheDocument()
    expect(s.getByText(/Chưa có payload/).query()).toBeNull()
  })
})
