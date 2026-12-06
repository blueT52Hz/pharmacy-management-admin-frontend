import { strToU8, zipSync } from 'fflate'
import type { ImportTab } from './plan-leaflet-import'

const IMAGES_GUIDE = `HƯỚNG DẪN NHẬP HDSD HÀNG LOẠT BẰNG ẢNH (ZIP)

Cấu trúc thư mục trước khi nén thành ZIP:

ds-anh
|-- ten-thuoc-1
|   |-- trang-1.jpg
|   |-- trang-2.jpg
|-- ten-thuoc-2
|   |-- trang-1.jpg
|   |-- trang-2.jpg

Quy tắc:
- Mỗi thư mục chứa ảnh là ảnh của 1 thuốc (1 tờ HDSD). Tên thư mục được lưu làm tên nguồn của bản nháp.
- Ảnh trong thư mục được sắp theo tên (trang-2 trước trang-10), nên đặt tên có số trang.
- Nhận ảnh .jpg, .jpeg, .png, .webp, .heic, .heif. Ảnh phải nằm trong thư mục, ảnh để ngoài cùng sẽ bị báo lỗi.
- Có hay không thư mục bọc ngoài (như ds-anh) đều được.
- Thư mục hệ thống như __MACOSX, file .DS_Store, Thumbs.db được bỏ qua.
- Xoá các thư mục mẫu và file này, đặt ảnh thật của bạn rồi nén lại thành ZIP.
`

const DOCUMENTS_GUIDE = `HƯỚNG DẪN NHẬP HDSD HÀNG LOẠT BẰNG PDF/DOCX

Cấu trúc thư mục trước khi nén thành ZIP:

ds-thuoc
|-- hdsd-1.pdf
|-- hdsd-2.docx
|-- hdsd-3.pdf

Quy tắc:
- Mỗi file PDF hoặc DOCX là 1 thuốc (1 tờ HDSD). Tên file được lưu làm tên nguồn của bản nháp.
- Được trộn PDF và DOCX, đặt ở thư mục nào cũng được.
- DOCX chỉ đọc chữ, không đọc ảnh bên trong. Tài liệu scan hãy dùng PDF.
- Không cần nén ZIP: có thể chọn trực tiếp nhiều file PDF/DOCX.
- Thư mục hệ thống như __MACOSX, file .DS_Store, Thumbs.db được bỏ qua; file khác PDF/DOCX bị bỏ qua.
- Xoá file này, đặt các file thật của bạn rồi nén lại thành ZIP.
`

/** Tạo ZIP mẫu ngay trên trình duyệt: các thư mục mẫu (tab Ảnh) và file HUONG-DAN.txt giải thích quy tắc. */
export function buildSampleZip(tab: ImportTab): Uint8Array {
  const empty = new Uint8Array(0)
  if (tab === 'images') {
    return zipSync({
      'ds-anh/HUONG-DAN.txt': strToU8(IMAGES_GUIDE),
      'ds-anh/ten-thuoc-1/': empty,
      'ds-anh/ten-thuoc-2/': empty,
    })
  }
  return zipSync({ 'ds-thuoc/HUONG-DAN.txt': strToU8(DOCUMENTS_GUIDE) })
}

/** Tải ZIP mẫu về máy. */
export function downloadSampleZip(tab: ImportTab) {
  const name = tab === 'images' ? 'mau-nhap-hdsd-anh.zip' : 'mau-nhap-hdsd-pdf-docx.zip'
  const url = URL.createObjectURL(new Blob([buildSampleZip(tab) as BlobPart], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
