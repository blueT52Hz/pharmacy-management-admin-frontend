import { describe, expect, it } from 'vitest'
import { zipSync } from 'fflate'
import {
  filterPicked, mergePicked, planFromFiles, planFromZipEntries, planImport, ROOT_IMAGES_SOURCE, withTabHint, type ImportLimits,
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
    expect(plan.blockers[0]).toContain('không phải ZIP/PDF/DOCX')
  })

  it('chặn khi tổng dung lượng vượt giới hạn', () => {
    expect(planFromFiles([e('a.pdf', 2 * MIB), e('b.pdf', 9 * MIB)], limits).blockers[0]).toContain('10 MiB')
  })
})

describe('gộp nhiều file', () => {
  const zipA = { name: 'a.zip', size: 1000, entries: [e('x/1.jpg'), e('y/1.jpg')] }
  const zipB = { name: 'b.zip', size: 1000, entries: [e('z/1.jpg'), e('r.jpg')] }

  it('nhiều ZIP gộp mục, có tiền tố tên zip, ảnh ở gốc cũng có tiền tố', () => {
    const plan = planImport([zipA, zipB], { ...limits, maxImportLeaflets: 5 })
    expect(plan.items.map((i) => [i.source, i.status])).toEqual([
      ['a.zip/x', 'OK'], ['a.zip/y', 'OK'], ['b.zip/(thư mục gốc của ZIP)', 'ERROR'], ['b.zip/z', 'OK'],
    ])
    expect(plan.count).toBe(3)
    expect(plan.fileCount).toBe(2)
    expect(plan.totalBytes).toBe(2000)
  })

  it('đúng 1 ZIP thì không tiền tố', () => {
    expect(planImport([zipA], limits).items.map((i) => i.source)).toEqual(['x', 'y'])
  })

  it('ZIP + PDF: ZIP có tiền tố, PDF lẻ là tên file', () => {
    const plan = planImport([zipA, { name: 'c.pdf', size: 10 }], limits)
    expect(plan.items.map((i) => i.source)).toEqual(['a.zip/x', 'a.zip/y', 'c.pdf'])
    expect(plan.blockers).toEqual([])
  })

  it('chốt an toàn tính gộp mọi ZIP', () => {
    const big = (name: string) => ({ name, size: 10, entries: [e('d/1.pdf', 160 * MIB)] })
    expect(planImport([big('a.zip'), big('b.zip')], limits).blockers.join()).toContain('giải nén')
    const many = (name: string) => ({ name, size: 10, entries: Array.from({ length: 600 }, (_, i) => e(`f${i}.txt`)) })
    expect(planImport([many('a.zip'), many('b.zip')], limits).blockers.join()).toContain('1000')
  })

  it('chặn khi số file vượt giới hạn hoặc tổng dung lượng vượt', () => {
    const docs = ['a', 'b', 'c', 'd'].map((n) => ({ name: `${n}.pdf`, size: 10 }))
    expect(planImport(docs, limits).blockers.join()).toContain('Tối đa 3 file')
    expect(planImport([{ name: 'a.zip', size: 6 * MIB, entries: [e('a.pdf')] }, { name: 'b.pdf', size: 6 * MIB }], limits).blockers[0]).toContain('10 MiB')
  })
})

describe('chọn cộng dồn', () => {
  const f = (name: string, size = 1, lastModified = 1) => new File([new Uint8Array(size)], name, { lastModified })

  it('thêm vào danh sách theo thứ tự, bỏ trùng tên + dung lượng + ngày sửa', () => {
    const first = mergePicked([], [f('1.pdf')])
    const next = mergePicked(first, [f('1.pdf'), f('2.pdf'), f('1.pdf', 2)])
    expect(next.map((x) => [x.name, x.size])).toEqual([['1.pdf', 1], ['2.pdf', 1], ['1.pdf', 2]])
  })

  it('tab Ảnh chỉ nhận ZIP, tab PDF/DOCX nhận ZIP/PDF/DOCX, ảnh lẻ bị từ chối', () => {
    const picked = [f('a.zip'), f('b.pdf'), f('c.docx'), f('d.jpg'), f('e.txt')]
    expect(filterPicked(picked, 'images').accepted.map((x) => x.name)).toEqual(['a.zip'])
    const docs = filterPicked(picked, 'documents')
    expect(docs.accepted.map((x) => x.name)).toEqual(['a.zip', 'b.pdf', 'c.docx'])
    expect(docs.rejected).toHaveLength(2)
    expect(docs.rejected[0]).toContain('ZIP')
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
