import { describe, expect, it } from 'vitest'
import { groupedPriceRowPageSchema, priceRowPageSchema } from '@/api/contract'
import { DEMO_PASSWORD } from '@/mocks/seed/users'

const api = (p: string) => `/api${p}`

async function tokenFor(username: string) {
  const res = await fetch(api('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: DEMO_PASSWORD }),
  })
  return (await res.json()).accessToken as string
}

const get = async (user: string, path: string) =>
  fetch(api(path), { headers: { Authorization: `Bearer ${await tokenFor(user)}` } })
const put = async (user: string, path: string, body: unknown) =>
  fetch(api(path), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await tokenFor(user)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

describe('mock /price-books khớp hợp đồng BE mới', () => {
  it('rows trả đúng shape {drugId, unitId, code, name, unitName, factor, generalPrice}', async () => {
    const res = await get('chuhieuthuoc', '/price-books/rows?page=1&pageSize=5')
    expect(res.status).toBe(200)
    const page = priceRowPageSchema.parse(await res.json())
    expect(page.items.length).toBeGreaterThan(0)
    expect(Object.keys(page.items[0]).sort()).toEqual(
      ['code', 'drugId', 'factor', 'generalPrice', 'name', 'unitId', 'unitName']
    )
  })

  it('grouped-rows gom theo thuốc, total = số thuốc, lọc theo code', async () => {
    const all = groupedPriceRowPageSchema.parse(await (await get('superadmin', '/price-books/grouped-rows?pageSize=1000')).json())
    expect(all.total).toBe(all.items.length)
    const first = all.items[0]
    const one = groupedPriceRowPageSchema.parse(
      await (await get('superadmin', `/price-books/grouped-rows?codes=${encodeURIComponent(first.code)}`)).json()
    )
    expect(one.items.map((g) => g.drugId)).toEqual([first.drugId])
  })

  it('query cũ (branchId, bookIds, stock, priceOp, priceCompare, missingInBook) → 400', async () => {
    for (const q of ['branchId=b1', 'bookIds=x', 'stock=in_stock', 'priceOp=lt', 'priceCompare=avgCost', 'missingInBook=x']) {
      expect((await get('chuhieuthuoc', `/price-books/rows?${q}`)).status, q).toBe(400)
      expect((await get('chuhieuthuoc', `/price-books/grouped-rows?${q}`)).status, q).toBe(400)
    }
  })

  it('khớp BE: đọc cần product:read (có thì 200), sửa giá chung cần price-book:update (nhân viên → 403)', async () => {
    for (const user of ['quanly1', 'duocsi1']) {
      expect((await get(user, '/price-books/rows')).status).toBe(200)
      expect((await get(user, '/price-books/grouped-rows')).status).toBe(200)
    }
    // Nhân viên không có price-book:update → 403 (quản lý có quyền này nên qua được tầng quyền).
    expect((await put('duocsi1', '/price-books/general-price', { drugId: 'd-001', unitId: 'u1', price: 1000 })).status).toBe(403)
  })

  it('PUT general-price: giá 0 → 400; giá hợp lệ → {ok:true} và rows đọc lại giá mới', async () => {
    const page = priceRowPageSchema.parse(await (await get('chuhieuthuoc', '/price-books/rows?page=1&pageSize=1')).json())
    const row = page.items[0]
    const body = { drugId: row.drugId, unitId: row.unitId }
    expect((await put('chuhieuthuoc', '/price-books/general-price', { ...body, price: 0 })).status).toBe(400)
    const ok = await put('chuhieuthuoc', '/price-books/general-price', { ...body, price: 12345 })
    expect(await ok.json()).toEqual({ ok: true })
    const after = priceRowPageSchema.parse(
      await (await get('chuhieuthuoc', `/price-books/rows?codes=${encodeURIComponent(row.code)}`)).json()
    )
    expect(after.items.find((r) => r.unitId === row.unitId)?.generalPrice).toBe(12345)
    await put('chuhieuthuoc', '/price-books/general-price', { ...body, price: row.generalPrice })
  })
})
