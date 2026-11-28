import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import { useWidePayment } from './pos-normal-sale-panel'

describe('useWidePayment', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('đổi và nhớ lựa chọn trong localStorage', async () => {
    const { result } = await renderHook(() => useWidePayment())
    expect(result.current[0]).toBe(false)
    result.current[1]()
    await vi.waitFor(() => expect(result.current[0]).toBe(true))
    expect(localStorage.getItem('pos-payment-wide')).toBe('1')
    const again = await renderHook(() => useWidePayment())
    expect(again.result.current[0]).toBe(true)
  })

  it('localStorage ném lỗi vẫn chạy bình thường', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const { result } = await renderHook(() => useWidePayment())
    expect(result.current[0]).toBe(false)
    result.current[1]()
    await vi.waitFor(() => expect(result.current[0]).toBe(true))
  })
})
