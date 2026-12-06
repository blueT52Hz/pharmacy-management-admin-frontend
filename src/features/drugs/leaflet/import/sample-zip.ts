import { strToU8, zipSync } from 'fflate'

const GUIDE = `HƯỚNG DẪN NHẬP HDSD HÀNG LOẠT (ZIP, PDF, DOCX)

Cấu trúc thư mục trước khi nén thành ZIP:

ds-hdsd
|-- Forlax
|   |-- trang-1.jpg
|   |-- trang-2.jpg
|   |-- trang-3.jpg
|-- Panadol
|   |-- trang-1.jpg
|   |-- trang-2.jpg
|-- hdsd-smecta.pdf
|-- hdsd-hapacol.docx

Quy tắc:
- Mỗi thư mục chứa ảnh là ảnh của 1 thuốc (1 tờ HDSD). Tên thư mục được lưu làm tên nguồn của bản nháp.
- Ảnh trong thư mục được sắp theo tên (trang-2 trước trang-10), nên đặt tên có số trang.
- Nhận ảnh .jpg, .jpeg, .png, .webp, .heic, .heif. Ảnh phải nén trong ZIP và nằm trong thư mục, ảnh để ngoài cùng sẽ bị báo lỗi.
- Mỗi file PDF hoặc DOCX là 1 thuốc, đặt ở thư mục nào cũng được; có thể chọn lẻ hoặc nằm trong ZIP.
- DOCX chỉ đọc chữ, không đọc ảnh bên trong. Tài liệu scan hãy dùng PDF.
- Có hay không thư mục bọc ngoài (như ds-hdsd) đều được.
- Thư mục hệ thống như __MACOSX, file .DS_Store, Thumbs.db được bỏ qua; file khác ảnh, PDF, DOCX bị bỏ qua.
- Có thể chọn nhiều file ZIP/PDF/DOCX cùng lúc, chọn nhiều lần từ nhiều thư mục.
- Xoá các thư mục mẫu và file này, đặt ảnh/PDF/DOCX thật của bạn rồi nén lại thành ZIP.
`

/** Tạo ZIP mẫu ngay trên trình duyệt: các thư mục ảnh mẫu (rỗng) và file HUONG-DAN.txt giải thích quy tắc. */
export function buildSampleZip(): Uint8Array {
  const empty = new Uint8Array(0)
  return zipSync({
    'ds-hdsd/HUONG-DAN.txt': strToU8(GUIDE),
    'ds-hdsd/Forlax/': empty,
    'ds-hdsd/Panadol/': empty,
  })
}

/** Tải ZIP mẫu về máy. */
export function downloadSampleZip() {
  const url = URL.createObjectURL(new Blob([buildSampleZip() as BlobPart], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'mau-nhap-hdsd.zip'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
