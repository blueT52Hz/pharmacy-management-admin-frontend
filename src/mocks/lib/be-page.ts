import { HttpResponse } from 'msw'

/** Giống `AbstractBaseQuery` của BE: `limit` mặc định 10, tối đa 100; số không hợp lệ thì về mặc định. */
export function readBePageQuery(url: string) {
  const q = new URL(url).searchParams
  const num = (key: string, fallback: number) => {
    const n = Number(q.get(key))
    return Number.isInteger(n) && n > 0 ? n : fallback
  }
  return {
    q,
    page: num('page', 1),
    limit: Math.min(100, num('limit', 10)),
    search: q.get('search')?.trim() || undefined,
  }
}

/** Trả một trang theo dạng BE `{ hits, total, page, totalPages, limit }`. */
export function bePageResponse<T>(rows: T[], page: number, limit: number) {
  return HttpResponse.json({
    hits: rows.slice((page - 1) * limit, page * limit),
    total: rows.length,
    page,
    totalPages: Math.ceil(rows.length / limit),
    limit,
  })
}
