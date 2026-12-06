import { describe, expect, it } from 'vitest'
import { validateLeafletFiles } from './leaflet-file-validation'

describe('giới hạn tải ảnh HDSD', () => {
  const limits = { maxImages: 2, maxImageMb: 1, maxDocumentMb: 20, maxPdfPages: 30, maxImportLeaflets: 20, maxImportMb: 100 }
  const image = (bytes: number) => new File([new Uint8Array(bytes)], 'trang.png', { type: 'image/png' })

  it('nhận đúng số ảnh và dung lượng tối đa', () => {
    expect(validateLeafletFiles([image(1_048_576), image(1)], limits)).toEqual({ general: null, errors: [] })
  })

  it('báo vượt số ảnh và đánh dấu file vượt dung lượng đúng một byte', () => {
    const oversized = image(1_048_577)
    const result = validateLeafletFiles([image(1), image(2), oversized], limits)
    expect(result.general).toContain('2 ảnh')
    expect(result.errors).toEqual([{ file: oversized, reason: expect.stringContaining('1 MiB') }])
  })

  it('cho phép tăng cả hai giới hạn vượt các giá trị mặc định', () => {
    const files = [image(5_242_881), ...Array.from({ length: 20 }, () => image(1))]
    expect(validateLeafletFiles(files, { ...limits, maxImages: 21, maxImageMb: 6 })).toEqual({ general: null, errors: [] })
  })
})
