import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { useCartStore } from '@/stores/cart-store'
import { PosPrescriptionFields } from './pos-prescription-fields'

describe('PosPrescriptionFields', () => {
  afterEach(() => useCartStore.getState().setPrescription(undefined))

  it('shows a visible label for every field', async () => {
    useCartStore.getState().setPrescription({ doctorName: '' })
    const { getByText } = await render(<PosPrescriptionFields />)
    for (const label of ['Mã đơn thuốc', 'Ngày kê đơn', 'Bác sĩ kê đơn', 'Cơ sở khám bệnh', 'Chẩn đoán']) {
      await expect.element(getByText(label, { exact: true })).toBeVisible()
    }
  })

  it('shows the typed value in full on hover', async () => {
    const diagnosis = 'Viêm họng cấp do liên cầu khuẩn, kèm sốt cao và đau đầu kéo dài'
    useCartStore.getState().setPrescription({ doctorName: '', diagnosis })
    const { getByPlaceholder } = await render(<PosPrescriptionFields />)
    await userEvent.hover(getByPlaceholder('Chẩn đoán ghi trên đơn'))
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(`Chẩn đoán${diagnosis}`)
  })

  // Bề ngang nội dung khung thanh toán: drawer 512px (trừ lề) và cột Bán nhanh hẹp nhất.
  it.each([400, 340])('khung đơn thuốc rộng hết khung, nhãn một dòng, ô cùng cao ở %ipx', async (width) => {
    useCartStore.getState().setPrescription({ doctorName: '', prescribedAt: '2026-11-28' })
    const { container } = await render(
      <div style={{ width }}>
        <PosPrescriptionFields action={<button type='button'>Thông tin bệnh nhân</button>} />
      </div>,
    )
    const wrap = container.firstElementChild as HTMLElement
    const box = wrap.querySelector('.rounded-md.border') as HTMLElement
    expect(box.getBoundingClientRect().width).toBe(width)
    wrap.querySelectorAll('span.truncate').forEach((c) => expect(c.getBoundingClientRect().height).toBeLessThan(20))
    const heights = [...box.querySelectorAll('input')].map((i) => Math.round(i.getBoundingClientRect().height))
    expect(new Set(heights).size).toBe(1)
    const date = box.querySelector('input[aria-label="Ngày kê đơn"]') as HTMLInputElement
    expect(date.scrollWidth).toBeLessThanOrEqual(date.clientWidth)
  })
})
