import { beforeAll, describe, expect, it } from 'vitest'
import { renderHook } from 'vitest-browser-react'
import { act } from 'react'
import { usePagedList } from '@/hooks/use-paged-list'

const nums = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('usePagedList', () => {
  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  it('cắt trang đúng và tính offset toàn cục', async () => {
    const { result } = await renderHook(() => usePagedList(nums(25), 10))
    expect(result.current.pageCount).toBe(3)
    expect(result.current.pageItems).toEqual(nums(10))
    act(() => result.current.setPage(3))
    expect(result.current.page).toBe(3)
    expect(result.current.offset).toBe(20)
    expect(result.current.pageItems).toEqual([21, 22, 23, 24, 25])
  })

  it('kẹp trang khi setPage vượt phạm vi', async () => {
    const { result } = await renderHook(() => usePagedList(nums(25), 10))
    act(() => result.current.setPage(99))
    expect(result.current.page).toBe(3)
    act(() => result.current.setPage(-4))
    expect(result.current.page).toBe(1)
  })

  it('kẹp về trang cuối khi danh sách co lại', async () => {
    const { result, rerender } = await renderHook(({ n }: { n: number } = { n: 25 }) => usePagedList(nums(n), 10))
    act(() => result.current.setPage(3))
    await rerender({ n: 12 })
    expect(result.current.page).toBe(2)
    expect(result.current.pageItems).toEqual([11, 12])
  })

  it('0 phần tử vẫn có 1 trang rỗng', async () => {
    const { result } = await renderHook(() => usePagedList([], 10))
    expect(result.current.pageCount).toBe(1)
    expect(result.current.page).toBe(1)
    expect(result.current.pageItems).toEqual([])
  })
})
