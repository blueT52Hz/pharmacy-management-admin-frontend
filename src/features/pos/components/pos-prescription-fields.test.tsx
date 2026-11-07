import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { useCartStore } from '@/stores/cart-store'
import { PosPrescriptionFields } from './pos-prescription-fields'

describe('PosPrescriptionFields', () => {
  afterEach(() => useCartStore.getState().setPrescription(undefined))

  it('shows the full field hint on hover', async () => {
    useCartStore.getState().setPrescription({ doctorName: '' })
    const { getByPlaceholder } = await render(<PosPrescriptionFields />)
    await userEvent.hover(getByPlaceholder('Bác sĩ kê đơn *'))
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Bác sĩ kê đơn (bắt buộc)')
  })

  it('shows the typed value in full on hover', async () => {
    const diagnosis = 'Viêm họng cấp do liên cầu khuẩn, kèm sốt cao và đau đầu kéo dài'
    useCartStore.getState().setPrescription({ doctorName: '', diagnosis })
    const { getByPlaceholder } = await render(<PosPrescriptionFields />)
    await userEvent.hover(getByPlaceholder('Chẩn đoán'))
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(`Chẩn đoán${diagnosis}`)
  })
})
