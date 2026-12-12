import { describe, expect, it } from 'vitest'
import { beCatalogDrugDetailSchema } from '@/api/hooks/use-catalog-drugs-be'
import {
  formatCatalogDate,
  formatCatalogDateTime,
  LEAFLET_FIELD_LABELS,
  leafletFieldText,
  leafletSection,
  leafletVersionLine,
  shouldOpenRowDetail,
} from './catalog-drug-detail-view'

const fields = Object.fromEntries(
  Object.keys(LEAFLET_FIELD_LABELS).map((k) => [k, null])
)
const leaflet = (over = {}) =>
  ({
    version: 2,
    attachedAt: '2026-11-20T02:00:00.000Z',
    fields,
    ...over,
  }) as never

describe('định dạng', () => {
  it('ngày dd/mm/yyyy từ ISO ngày hoặc giờ; trống → "-"', () => {
    expect(formatCatalogDate('2028-05-10')).toBe('10/05/2028')
    expect(formatCatalogDate('2026-11-20T02:00:00.000Z')).toBe('20/11/2026')
    expect(formatCatalogDate(null)).toBe('-')
    expect(formatCatalogDate('')).toBe('-')
    expect(formatCatalogDate('abc')).toBe('-')
    expect(formatCatalogDateTime(undefined)).toBe('-')
    expect(formatCatalogDateTime('2026-12-01T03:00:00.000Z')).toBe(
      '01/12/2026 10:00'
    )
  })
  it('nhãn đủ 12 trường tiếng Việt', () => {
    expect(Object.keys(LEAFLET_FIELD_LABELS)).toHaveLength(12)
    expect(LEAFLET_FIELD_LABELS.dosage).toBe('Liều dùng và cách dùng')
    expect(LEAFLET_FIELD_LABELS.shelfLife).toBe('Hạn dùng')
  })
  it('trường trống → "-", giữ xuống dòng', () => {
    expect(leafletFieldText(null)).toBe('-')
    expect(leafletFieldText('  ')).toBe('-')
    expect(leafletFieldText('a\nb')).toBe('a\nb')
  })
  it('dòng phiên bản', () => {
    expect(
      leafletVersionLine({ version: 2, attachedAt: '2026-11-20T02:00:00Z' })
    ).toBe('Phiên bản 2 · gắn ngày 20/11/2026')
    expect(leafletVersionLine({ version: 1, attachedAt: null })).toBe(
      'Phiên bản 1'
    )
  })
})

describe('leafletSection', () => {
  it('có leaflet → 12 trường, null hiện "-"', () => {
    const s = leafletSection(
      'EXTRACTED',
      leaflet({ fields: { ...fields, storage: 'Nơi khô' } })
    )
    expect(s.kind).toBe('fields')
    if (s.kind === 'fields') {
      expect(s.fields).toHaveLength(12)
      expect(s.fields.find((f) => f.key === 'storage')?.value).toBe('Nơi khô')
      expect(s.fields.find((f) => f.key === 'overdose')?.value).toBe('-')
    }
  })
  it('leaflet null: NONE → none; ATTACHED → attached-no-fields', () => {
    expect(leafletSection('NONE', null).kind).toBe('none')
    expect(leafletSection('ATTACHED', null).kind).toBe('attached-no-fields')
  })
})

describe('schema chi tiết', () => {
  it('BE cũ thiếu leaflet → null, units/products rỗng', () => {
    const d = beCatalogDrugDetailSchema.parse({
      id: '1',
      code: 'c',
      name: 'n',
      isPrescription: false,
    })
    expect(d.leaflet).toBeNull()
    expect(d.units).toEqual([])
    expect(d.products).toEqual([])
    expect(d.leafletLevel).toBe('NONE')
  })
})

describe('shouldOpenRowDetail', () => {
  const mk = () => {
    const tr = document.createElement('tr')
    tr.innerHTML =
      '<td><span id="t">x</span></td><td><button id="b"><i id="i"></i></button></td><td><a id="a" href="#">l</a></td><td><input id="c" type="checkbox"></td>'
    document.body.append(tr)
    return tr
  }
  it('ô thường mở; nút/link/checkbox không', () => {
    const tr = mk()
    const q = (id: string) => tr.querySelector('#' + id)
    expect(shouldOpenRowDetail(q('t'), tr)).toBe(true)
    expect(shouldOpenRowDetail(q('i'), tr)).toBe(false)
    expect(shouldOpenRowDetail(q('a'), tr)).toBe(false)
    expect(shouldOpenRowDetail(q('c'), tr)).toBe(false)
    expect(shouldOpenRowDetail(document.body, tr)).toBe(false)
    tr.remove()
  })
})
