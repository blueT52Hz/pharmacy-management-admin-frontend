import { describe, expect, it } from 'vitest'
import { formatTextImportSource, parseTextImportSource } from './leaflet-text-import-source'

describe('formatTextImportSource', () => {
  it('CSV: chỉ còn "Dòng N"', () => {
    expect(formatTextImportSource('hdsd_100_vision.csv#dòng 2')).toBe('Dòng 2')
    expect(parseTextImportSource('hdsd_100_vision.csv#dòng 2').file).toBe('hdsd_100_vision.csv')
  })

  it('ZIP: bỏ tên zip, giữ đường dẫn trong zip', () => {
    expect(formatTextImportSource('ds.zip/300100126124.txt')).toBe('300100126124.txt')
    expect(formatTextImportSource('ds.zip/thu-muc/a.txt')).toBe('thu-muc/a.txt')
    expect(parseTextImportSource('ds.zip/a.txt')).toEqual({ kind: 'zip', file: 'ds.zip', label: 'a.txt' })
  })

  it('không khớp mẫu thì giữ nguyên', () => {
    expect(formatTextImportSource('abc')).toBe('abc')
    expect(parseTextImportSource('abc').file).toBeNull()
  })
})
