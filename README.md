# Nhà Thuốc Số - Trang quản trị

Ứng dụng web quản lý chuỗi nhà thuốc: bán hàng tại quầy, kho, mua hàng, khách hàng, báo cáo và liên thông CSDL Dược. Đây là frontend; dữ liệu do `pharmacy-management-system-backend` cung cấp.

## Chức năng chính

| Nhóm | Nội dung |
|---|---|
| Bán hàng | Màn POS, thanh toán, hoá đơn, trợ lý thuốc (chatbot AI) |
| Hàng hoá | Danh mục hàng hoá, danh sách thuốc, nhóm hàng, đơn vị tính, nhà sản xuất, thiết lập giá, phân tích tương tác thuốc |
| Kho | Lô hàng, sổ kho, kiểm kho, điều chuyển, xuất dùng nội bộ, xuất huỷ |
| Mua hàng | Nhà cung cấp, nhập hàng, trả hàng nhập |
| Khách hàng và nhân viên | Hồ sơ khách hàng, nhân viên, vai trò và quyền |
| Báo cáo | Doanh thu và tồn kho, đối soát, cuối ngày, nhà cung cấp, nhân viên, lượng dùng chatbot AI và OCR |
| Liên thông CSDL Dược | Kết nối, ghép mã thuốc, lịch sử đồng bộ, nhật ký |
| Hệ thống | Chi nhánh, nhật ký thao tác, sự kiện bảo mật, cài đặt |

- Menu và thao tác hiển thị theo quyền của tài khoản.
- Khách quét QR trên hoá đơn để xem hướng dẫn dùng thuốc tại `/guidance/<token>`, không cần đăng nhập.
- Mục có nhãn "Sắp có" trên menu chưa được xây dựng.

## Công nghệ

- React 19, TypeScript, Vite
- TanStack Router, TanStack Query, TanStack Table
- Tailwind CSS 4, shadcn/ui (Radix UI)
- Zustand, React Hook Form, Zod, Axios
- MSW (giả lập API), Vitest chạy trên trình duyệt (Playwright)

## Chạy dự án

Cần Node.js 22.

```bash
npm install
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
npm run dev            # http://localhost:5790
```

Cổng 5790 là cố định. Nếu cổng đang bận, Vite báo lỗi và không tự đổi cổng.

Với cấu hình mặc định trong `.env.example`, mọi API được giả lập nên chạy được mà không cần backend.

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `VITE_API_URL` | Đường dẫn gốc của API, giữ `/api` |
| `VITE_ENABLE_MOCKS` | `false` là tắt hẳn MSW, mọi request đi tới backend. Mặc định bật |
| `VITE_REAL_DOMAINS` | Các domain dùng backend thật khi đang bật MSW, cách nhau bằng dấu phẩy. Để trống là giả lập toàn bộ |
| `VITE_BE_TARGET` | Địa chỉ backend cho Vite dev proxy, mặc định `http://localhost:3790` |

Vite đọc `.env`, file này không được commit. Nếu lưu sẵn nhiều cấu hình (ví dụ `.env.dev`, `.env.production`, cũng không được commit) thì chép file cần dùng đè lên `.env`.

### Nối với backend

1. Chạy `pharmacy-management-system-backend` (cổng 3790).
2. Đặt `VITE_REAL_DOMAINS` trong `.env`, ví dụ `auth,user,role,branch`.
3. Khởi động lại `npm run dev`.

Một số domain phụ thuộc nhau, ví dụ `stock` cần `goods-receipt`. Danh sách domain và ràng buộc nằm trong `src/api/real-domains.ts`; khi khai thiếu, console trình duyệt hiện cảnh báo cho phần lớn trường hợp.

Muốn màn Cài đặt OCR ghi cấu hình thật thì phải có `system-setting`. Nếu thiếu, màn hình vẫn báo đã lưu nhưng dữ liệu chỉ ghi vào phần giả lập.

## Lệnh thường dùng

| Lệnh | Việc làm |
|---|---|
| `npm run dev` | Chạy môi trường phát triển |
| `npm run build` | Kiểm tra kiểu và build vào `dist/` |
| `npm run preview` | Xem bản build |
| `npm run lint` | Chạy ESLint |
| `npm run format` | Định dạng bằng Prettier |
| `npm run test:browser:install` | Cài Chromium cho test (chạy một lần) |
| `npm test` | Chạy test |
| `npm run test:coverage` | Chạy test kèm độ phủ |

Test luôn chạy với API giả lập, không phụ thuộc `VITE_REAL_DOMAINS` trong `.env`.

## Cấu trúc thư mục

```
src/
├── api/          # client HTTP, hook gọi API, khai báo domain thật
├── components/   # component dùng chung (ui/ là shadcn, layout/ là khung và menu)
├── config/       # cấu hình ứng dụng
├── context/      # theme, font, layout, tìm kiếm
├── features/     # mỗi màn hình nghiệp vụ một thư mục
├── hooks/        # hook dùng chung
├── lib/          # hàm tiện ích: tiền, giờ Việt Nam, phân quyền...
├── mocks/        # handler MSW
├── routes/       # route theo file của TanStack Router
├── stores/       # store Zustand
└── styles/       # CSS và theme
```

- `src/routeTree.gen.ts` được sinh tự động, không sửa tay.
- Menu bên khai báo ở `src/components/layout/data/sidebar-data.ts`.

## Component shadcn/ui đã chỉnh sửa

Các component dưới đây khác bản gốc (chủ yếu để hỗ trợ RTL). Khi cập nhật bằng shadcn CLI cần gộp tay, không ghi đè:

`alert-dialog`, `calendar`, `command`, `dialog`, `dropdown-menu`, `scroll-area`, `select`, `separator`, `sheet`, `sidebar`, `sonner`, `switch`, `table`

## Triển khai

`Dockerfile` build ứng dụng rồi phục vụ bằng nginx. `nginx.conf` chuyển `/api/` và `/uploads/` sang backend, đồng thời chặn `/api/internal`.

Vite đọc các biến `VITE_*` từ `.env` **lúc build**, nên đổi giá trị thì phải build lại image.

Chạy cùng cả hệ thống bằng Docker Compose trong thư mục `docker` đặt cạnh repo này:

```bash
cd ../docker
docker compose build frontend
docker compose up -d postgres backend frontend
```

Xem thêm `docker/README.md`.

## Ghi nhận

Giao diện khởi đầu từ template [shadcn-admin](https://github.com/satnaing/shadcn-admin) của [@satnaing](https://github.com/satnaing), giấy phép MIT.
