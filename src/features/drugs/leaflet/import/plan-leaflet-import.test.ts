import { describe, expect, it } from 'vitest'
import { zipSync } from 'fflate'
import {
  checkImportSelection, planFromFiles, planFromZipEntries, ROOT_IMAGES_SOURCE, withTabHint, type ImportLimits,
} from './plan-leaflet-import'
import { listZipEntries } from './read-zip-entries'

const limits: ImportLimits = { maxImages: 3, maxImageMb: 1, maxDocumentMb: 2, maxImportLeaflets: 3, maxImportMb: 10 }
const MIB = 1024 * 1024
const e = (name: string, size = 100) => ({ name, size })

describe('gom ZIP thành các thuốc', () => {
  it('mỗi thư mục chứa ảnh là 1 thuốc, thư mục bọc ngoài bị bỏ qua, sắp tên số tự nhiên', () => {
    const plan = planFromZipEntries(
      [e('ds-anh/'), e('ds-anh/thuoc-10/trang-1.jpg'), e('ds-anh/thuoc-2/trang-2.PNG'), e('ds-anh/thuoc-2/trang-1.jpg')],
      1000,
      limits,
    )
    expect(plan.items.map((i) => [i.source, i.imageCount, i.status])).toEqual([
      ['ds-anh/thuoc-2', 2, 'OK'],
      ['ds-anh/thuoc-10', 1, 'OK'],
    ])
    expect(plan.blockers).toEqual([])
  })

  it('bỏ file rác, đuôi lạ thành mục bỏ qua, PDF/DOCX ở mọi cấp là 1 thuốc', () => {
    const plan = planFromZipEntries(
      [
        e('__MACOSX/ds/._a.pdf'), e('ds/.DS_Store'), e('ds/Thumbs.db'), e('ds/desktop.ini'), e('ds/.hidden.pdf'),
        e('ds/a.pdf'), e('ds/sub/b.DOCX'), e('ds/ghi-chu.txt'),
      ],
      1000,
      limits,
    )
    expect(plan.items.map((i) => [i.source, i.kind, i.status])).toEqual([
      ['ds/a.pdf', 'PDF', 'OK'],
      ['ds/ghi-chu.txt', null, 'SKIPPED'],
      ['ds/sub/b.DOCX', 'DOCX', 'OK'],
    ])
    expect(plan.count).toBe(2)
    expect(plan.skipped).toBe(1)
  })

  it('ảnh ở gốc ZIP gộp thành 1 mục lỗi', () => {
    const plan = planFromZipEntries([e('a.jpg'), e('b.jpg'), e('t/1.jpg')], 1000, limits)
    expect(plan.items.find((i) => i.source === ROOT_IMAGES_SOURCE)).toMatchObject({ status: 'ERROR', imageCount: 2 })
    expect(plan.count).toBe(1)
    expect(plan.blockers).toEqual([])
  })

  it('thư mục vượt số ảnh hoặc ảnh quá nặng thì mục đó lỗi; PDF quá nặng lỗi', () => {
    const plan = planFromZipEntries(
      [
        ...['1', '2', '3', '4'].map((n) => e(`nhieu/${n}.jpg`)),
        e('nang/1.jpg', MIB + 1), e('ok/1.jpg'), e('x.pdf', 2 * MIB + 1),
      ],
      1000,
      limits,
    )
    const by = Object.fromEntries(plan.items.map((i) => [i.source, i.status]))
    expect(by).toEqual({ nhieu: 'ERROR', nang: 'ERROR', ok: 'OK', 'x.pdf': 'ERROR' })
    expect(plan.blockers).toEqual([])
  })

  it('chặn khi không có thuốc, vượt số thuốc, vượt dung lượng ZIP', () => {
    expect(planFromZipEntries([e('a.txt')], 1, limits).blockers).toHaveLength(1)
    const many = ['a', 'b', 'c', 'd'].map((n) => e(`${n}.pdf`))
    expect(planFromZipEntries(many, 1, limits).blockers[0]).toContain('Tối đa 3 thuốc')
    expect(planFromZipEntries([e('a.pdf')], 10 * MIB + 1, limits).blockers[0]).toContain('10 MiB')
  })

  it('tab Ảnh báo rõ khi ZIP không có thuốc nào và không có thư mục ảnh', () => {
    const plan = withTabHint(planFromZipEntries([e('a.txt')], 1, limits), 'images')
    expect(plan.blockers[0]).toContain('không có thư mục ảnh')
  })

  it('tab Ảnh: ZIP chỉ có PDF/DOCX không chặn, chỉ gợi ý', () => {
    const plan = withTabHint(planFromZipEntries([e('a.pdf')], 1, limits), 'images')
    expect(plan.blockers).toEqual([])
    expect(plan.hints).toHaveLength(1)
  })

  it('nhận ảnh .heif và tính dung lượng giải nén chỉ trên entry sẽ dùng', () => {
    const ok = planFromZipEntries([e('a/1.heif')], 1, limits)
    expect(ok.items[0]).toMatchObject({ kind: 'IMAGES', status: 'OK' })
    const junk = planFromZipEntries([e('a.pdf'), e('__MACOSX/x.pdf', 400 * MIB), e('.hid', 400 * MIB), e('d/')], 1, limits)
    expect(junk.blockers).toEqual([])
    expect(planFromZipEntries([e('a.pdf', 301 * MIB)], 1, limits).blockers[0]).toContain('giải nén')
  })
})

describe('nhiều file lẻ', () => {
  it('mỗi file 1 thuốc, đuôi khác chặn gửi', () => {
    const plan = planFromFiles([e('b.pdf'), e('a.docx'), e('anh.jpg')], limits)
    expect(plan.count).toBe(2)
    expect(plan.blockers[0]).toContain('không phải PDF/DOCX')
  })

  it('chặn khi tổng dung lượng vượt giới hạn', () => {
    expect(planFromFiles([e('a.pdf', 2 * MIB), e('b.pdf', 9 * MIB)], limits).blockers[0]).toContain('10 MiB')
  })
})

describe('kiểm lựa chọn theo tab', () => {
  it('tab Ảnh chỉ nhận 1 ZIP', () => {
    expect(checkImportSelection(['a.zip'], 'images')).toEqual({ zip: true, error: null })
    expect(checkImportSelection(['a.pdf'], 'images').error).not.toBeNull()
    expect(checkImportSelection(['a.zip', 'b.zip'], 'images').error).not.toBeNull()
  })

  it('tab PDF/DOCX nhận 1 ZIP hoặc nhiều file, không trộn', () => {
    expect(checkImportSelection(['a.zip'], 'documents')).toEqual({ zip: true, error: null })
    expect(checkImportSelection(['a.pdf', 'b.docx'], 'documents')).toEqual({ zip: false, error: null })
    expect(checkImportSelection(['a.zip', 'b.pdf'], 'documents').error).not.toBeNull()
  })
})

describe('đọc entry ZIP không giải nén', () => {
  it('trả tên và dung lượng gốc', () => {
    const data = zipSync({ 'ds/a.pdf': new Uint8Array(500), 'ds/t/1.jpg': new Uint8Array(20) })
    expect(listZipEntries(data).sort((x, y) => x.name.localeCompare(y.name))).toEqual([
      { name: 'ds/a.pdf', size: 500 },
      { name: 'ds/t/1.jpg', size: 20 },
    ])
  })
})
