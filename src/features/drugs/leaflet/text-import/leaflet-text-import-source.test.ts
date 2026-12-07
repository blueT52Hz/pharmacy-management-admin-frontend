import { describe, expect, it } from 'vitest'
import { parseTextImportSource } from './leaflet-text-import-source'

describe('parseTextImportSource', () => {
  it('CSV: Dòng = số dòng, File = tên file CSV', () => {
    expect(parseTextImportSource('hdsd_100_vision.csv#dòng 2')).toEqual({
      kind: 'csv', line: 2, file: 'hdsd_100_vision.csv', origin: 'hdsd_100_vision.csv',
    })
  })

  it('ZIP: không có dòng, File = đường dẫn trong zip', () => {
    expect(parseTextImportSource('ds.zip/300100126124.txt')).toEqual({
      kind: 'zip', line: null, file: '300100126124.txt', origin: 'ds.zip',
    })
    expect(parseTextImportSource('ds.zip/thu-muc/a.txt').file).toBe('thu-muc/a.txt')
  })

  it('không khớp mẫu thì File = source nguyên', () => {
    expect(parseTextImportSource('abc')).toEqual({ kind: 'other', line: null, file: 'abc', origin: null })
  })
})
