import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent, page } from 'vitest/browser'
import { ManufacturerCountryCombobox } from './manufacturer-country-combobox'
import { countryOptions } from './manufacturer-country-options'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

vi.mock('@/api/hooks/use-manufacturers', () => ({
  // Đủ dài để danh sách có thanh cuộn.
  useManufacturerCountries: () => ({
    data: ['Việt Nam', 'Ấn Độ', 'Nhật Bản', ...Array.from({ length: 40 }, (_, i) => `Nước ${i + 1}`)],
  }),
}))

describe('countryOptions', () => {
  it('giá trị cũ ngoài danh sách được giữ lên đầu', () => {
    expect(countryOptions(['Việt Nam'], 'Viet Nam cũ')).toEqual(['Viet Nam cũ', 'Việt Nam'])
  })
  it('giá trị trong danh sách hoặc rỗng thì giữ nguyên', () => {
    expect(countryOptions(['Việt Nam'], 'Việt Nam')).toEqual(['Việt Nam'])
    expect(countryOptions(['Việt Nam'], '')).toEqual(['Việt Nam'])
  })
})

describe('ManufacturerCountryCombobox', () => {
  it('hiện giá trị cũ không nằm trong danh sách', async () => {
    await render(<ManufacturerCountryCombobox value='Xứ lạ' onChange={() => {}} />)
    await expect.element(page.getByRole('combobox', { name: 'Quốc gia' })).toHaveTextContent('Xứ lạ')
  })

  it('tìm không dấu và chọn', async () => {
    const onChange = vi.fn()
    await render(<ManufacturerCountryCombobox value='' onChange={onChange} />)
    await userEvent.click(page.getByRole('combobox', { name: 'Quốc gia' }))
    await userEvent.fill(page.getByPlaceholder('Tìm quốc gia...'), 'an do')
    await userEvent.click(page.getByRole('option', { name: 'Ấn Độ' }))
    expect(onChange).toHaveBeenCalledWith('Ấn Độ')
  })

  it('trong dialog: danh sách nhận cuộn chuột (không bị khoá cuộn của dialog chặn)', async () => {
    await render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Hãng</DialogTitle>
          <DialogDescription>Sửa hãng</DialogDescription>
          <ManufacturerCountryCombobox value='' onChange={() => {}} />
        </DialogContent>
      </Dialog>
    )
    await userEvent.click(page.getByRole('combobox', { name: 'Quốc gia' }))
    const list = page.getByRole('listbox').element()
    const wheel = new WheelEvent('wheel', { deltaY: 50, bubbles: true, cancelable: true })
    // Test không nạp CSS Tailwind → tự đặt chiều cao tối đa để danh sách có thanh cuộn.
    Object.assign(list.style, { maxHeight: '100px', overflowY: 'auto' })
    list.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(false)
  })

  it('bàn phím: mũi tên + Enter chọn', async () => {
    const onChange = vi.fn()
    await render(<ManufacturerCountryCombobox value='' onChange={onChange} />)
    await userEvent.click(page.getByRole('combobox', { name: 'Quốc gia' }))
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenCalledWith('Ấn Độ')
  })
})
