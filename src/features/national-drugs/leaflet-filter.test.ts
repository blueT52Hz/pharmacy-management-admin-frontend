import { describe, expect, it } from 'vitest'
import {
  isLeafletFilterActive,
  leafletQueryFromUrl,
  LEAFLET_LEVEL_LABELS,
  LEAFLET_URL_RESET,
} from './leaflet-filter'

describe('leaflet filter URL state', () => {
  it('mặc định (URL trống): công tắc bật, Tất cả', () => {
    expect(leafletQueryFromUrl({})).toEqual({
      leafletPriority: true,
      leafletLevels: undefined,
    })
    expect(isLeafletFilterActive({})).toBe(false)
  })
  it('tắt công tắc và chọn cấp', () => {
    expect(
      leafletQueryFromUrl({ leafletPriority: false, leafletLevel: 'ATTACHED' })
    ).toEqual({
      leafletPriority: false,
      leafletLevels: ['ATTACHED'],
    })
    expect(isLeafletFilterActive({ leafletPriority: false })).toBe(true)
    expect(isLeafletFilterActive({ leafletLevel: 'NONE' })).toBe(true)
  })
  it('reset về mặc định', () => {
    expect(isLeafletFilterActive(LEAFLET_URL_RESET)).toBe(false)
  })
  it('nhãn tiếng Việt', () => {
    expect(LEAFLET_LEVEL_LABELS.NONE).toBe('Chưa có HDSD')
  })
})
