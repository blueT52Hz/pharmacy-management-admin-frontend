import { describe, expect, it } from 'vitest'
import type { NationalDrugRow } from '@/api/contract'
import { store } from '@/mocks/store'
import { applyLeafletQuery } from './national-drugs'

const row = (
  id: string,
  leafletLevel: NationalDrugRow['leafletLevel']
): NationalDrugRow => ({
  nationalDrugId: id,
  name: id,
  registrationNumber: '',
  activeIngredient: '',
  strength: '',
  leafletLevel,
})
const rows = [
  row('a', 'NONE'),
  row('b', 'EXTRACTED'),
  row('c', 'ATTACHED'),
  row('d', 'EXTRACTED'),
]

describe('applyLeafletQuery', () => {
  it('ưu tiên: EXTRACTED > ATTACHED > NONE, giữ thứ tự cũ trong cùng cấp', () => {
    expect(
      applyLeafletQuery(rows, true, '').map((r) => r.nationalDrugId)
    ).toEqual(['b', 'd', 'c', 'a'])
  })
  it('không ưu tiên: giữ nguyên thứ tự', () => {
    expect(
      applyLeafletQuery(rows, false, '').map((r) => r.nationalDrugId)
    ).toEqual(['a', 'b', 'c', 'd'])
  })
  it('lọc theo cấp (nối dấu phẩy)', () => {
    expect(
      applyLeafletQuery(rows, false, 'ATTACHED,NONE').map(
        (r) => r.nationalDrugId
      )
    ).toEqual(['a', 'c'])
  })
})

describe('GET /api/drug/:id (mock)', () => {
  it('id không phải mã DQG mock thì không bị chặn bằng 404 mock (passthrough tới BE thật)', async () => {
    const res = await fetch('/api/drug/id-thuoc-khong-co-trong-mock').catch(() => null)
    const body = res ? await res.text() : ''
    expect(body).not.toContain('Không tìm thấy thuốc')
  })
  it('id là mã DQG mock thì mock xử lý (token sai -> 401)', async () => {
    const id = store.dqgNationalDrugs[0].nationalDrugId
    const res = await fetch(`/api/drug/${id}`, { headers: { Authorization: 'Bearer x' } })
    expect(res.status).toBe(401)
  })
})
