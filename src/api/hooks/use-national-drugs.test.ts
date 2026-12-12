import { beforeEach, describe, expect, it, vi } from 'vitest'
import { beCatalogDrugSchema } from './use-catalog-drugs-be'
import {
  buildBeDrugParams,
  joinUnitNames,
  toNationalDrugRow,
} from './use-national-drugs'

vi.mock('@/api/client', () => ({ api: { get: vi.fn() } }))

const base = { id: 'u1', code: 'VD-1', name: 'Para', isPrescription: false }
const q = { q: '', searchField: 'name' as const, page: 1, pageSize: 15 }

beforeEach(() => vi.clearAllMocks())

describe('joinUnitNames', () => {
  it('nối theo position bằng " > "', () => {
    expect(
      joinUnitNames([
        { position: 2, name: 'Hộp' },
        { position: 1, name: 'Viên' },
      ])
    ).toBe('Viên > Hộp')
  })
  it('trống → undefined', () => {
    expect(joinUnitNames([])).toBeUndefined()
    expect(joinUnitNames([{ position: 1, name: ' ' }])).toBeUndefined()
  })
})

describe('toNationalDrugRow', () => {
  it('BE cũ thiếu trường mới: units [], leafletLevel NONE, không quy cách', () => {
    const row = toNationalDrugRow(
      beCatalogDrugSchema.parse({ ...base, packagingSpec: 'Hộp CSDL' })
    )
    expect(row.leafletLevel).toBe('NONE')
    expect(row.unitName).toBeUndefined()
    expect(row.packaging).toBeUndefined()
  })
  it('lấy ĐVT từ units, quy cách từ leafletPackagingSpec', () => {
    const row = toNationalDrugRow(
      beCatalogDrugSchema.parse({
        ...base,
        packagingSpec: 'bỏ qua',
        leafletLevel: 'EXTRACTED',
        leafletPackagingSpec: 'Hộp 10 vỉ',
        units: [
          { position: 1, code: 'a', name: 'Viên', gtin: null },
          { position: 2, code: 'b', name: 'Hộp', gtin: '1' },
        ],
      })
    )
    expect(row).toMatchObject({
      unitName: 'Viên > Hộp',
      packaging: 'Hộp 10 vỉ',
      leafletLevel: 'EXTRACTED',
    })
  })
})

describe('buildBeDrugParams', () => {
  it('chỉ gửi tham số HDSD khi có giá trị', () => {
    expect(
      buildBeDrugParams({
        ...q,
        leafletPriority: true,
        leafletLevels: ['EXTRACTED', 'ATTACHED'],
      })
    ).toMatchObject({
      leafletPriority: true,
      leafletLevels: 'EXTRACTED,ATTACHED',
    })
    const off = buildBeDrugParams({
      ...q,
      leafletPriority: false,
      leafletLevels: [],
    })
    expect(off.leafletPriority).toBeUndefined()
    expect(off.leafletLevels).toBeUndefined()
  })
})
