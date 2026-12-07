import { unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { buildSampleTextImportZip } from './leaflet-text-import-csv-files'

describe('buildSampleTextImportZip', () => {
  it('chứa 2 file .txt đặt tên theo số đăng ký', () => {
    const names = Object.keys(unzipSync(buildSampleTextImportZip())).sort()
    expect(names).toEqual(['300100126124.txt', '893110372725.txt'])
  })
})
