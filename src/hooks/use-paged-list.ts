import { useState } from 'react'

export type PagedList<T> = {
  /** Các phần tử của trang hiện tại. */
  pageItems: T[]
  /** Chỉ số toàn cục (từ 0) của phần tử đầu trang, để tính số thứ tự và khoá dòng. */
  offset: number
  /** Trang hiện tại, đếm từ 1, đã kẹp trong [1, pageCount]. */
  page: number
  pageCount: number
  total: number
  setPage: (page: number) => void
}

/** Cắt danh sách theo trang. Trang vượt phạm vi (do danh sách co lại) được kẹp ngay khi render. */
export function usePagedList<T>(
  items: readonly T[],
  pageSize: number
): PagedList<T> {
  const [requested, setRequested] = useState(1)
  const total = items.length
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const clamp = (p: number) =>
    Math.min(Math.max(1, Math.trunc(p) || 1), pageCount)
  const page = clamp(requested)
  const offset = (page - 1) * pageSize
  return {
    pageItems: items.slice(offset, offset + pageSize),
    offset,
    page,
    pageCount,
    total,
    setPage: (p) => setRequested(clamp(p)),
  }
}
