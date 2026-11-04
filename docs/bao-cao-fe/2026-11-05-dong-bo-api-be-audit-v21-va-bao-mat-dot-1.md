# FE đồng bộ thay đổi API của BE: Audit log v2.1 + Sửa lỗi bảo mật đợt 1 (05/11/2026)

- **Nguồn yêu cầu:** báo cáo BE `Backend-NestJS/pharmacy-management-system-backend/docs/ends/2026-11-05-TONG-HOP-thay-doi-api-cho-FE.md`
  (chi tiết thêm: `2026-11-04-audit-v21-thay-doi-api-fe.md`, `2026-11-05-sua-loi-bao-mat-dot-1.md`, `2026-11-05-sua-2-loi-nho-tra-hang-ncc.md`).
- **BE tương ứng:** nhánh `feat/audit-v21` (commit mới nhất lúc làm: `0422cdc`).
- **FE:** làm trên nhánh `feat/be-drug-catalog` (chưa commit lúc viết báo cáo).

## Trước khi chạy thử (phía BE)

1. `npx prisma migrate deploy` (có migration `payments.kind` cho hoàn tiền).
2. `npm run seed:permissions` — cấp `security-event:read` và `internal-use-type:manage` cho ADMIN.
3. Tài khoản ADMIN **đăng nhập lại** để nhận quyền mới (nếu không, menu "Sự kiện bảo mật" không hiện và nút quản
   lý loại xuất nội bộ bị ẩn).

## Bảng đối chiếu: yêu cầu BE → việc FE đã làm

| # | Thay đổi BE | FE đã làm | File chính |
|---|---|---|---|
| 1 | `POST/PUT /transfer`: `note` bắt buộc (≤1000) | Ô "Ghi chú" → **"Lý do chuyển \*"**, chặn lưu khi trống/quá dài, luôn gửi `note` | `features/stock-transfers/components/transfer-form-sheet.tsx` |
| 1b | Phiếu PENDING cũ không có `note` không ship được | Hộp thoại "Gửi hàng" khoá nút và báo "bấm Sửa để bổ sung lý do" | `transfer-transition-dialogs.tsx` |
| 2 | `PATCH /permission/users/:id/role`: `reason` bắt buộc 1–500 | Form sửa người dùng: đổi vai trò thì hiện ô **"Lý do đổi vai trò \*"** (zod bắt buộc) | `features/users/components/user-form-schema.ts`, `user-role-branch-fields.tsx`, `user-mutate-dialog.tsx`, `use-user-form-submit.ts`, `api/hooks/use-users.ts` |
| 3 | `PUT /permission/roles/:code/permissions`: `reason` bắt buộc; FE hiện xác nhận thêm/bớt | Bấm "Lưu" mở **hộp thoại xác nhận** liệt kê quyền **Thêm/Bỏ** + ô lý do bắt buộc; không đổi gì thì báo "Chưa thay đổi quyền nào" | `features/roles/components/role-permissions-dialog.tsx`, `api/hooks/use-roles.ts` |
| 4 | `DELETE /user/:id`, `/permission/roles/:code`, `/branch/:id`: `?reason=` tuỳ chọn | Thêm ô **Lý do (không bắt buộc)** vào 3 hộp thoại xoá, gửi qua query `reason` | `user-delete-dialog.tsx`, `role-delete-dialog.tsx`, `branch-delete-dialog.tsx`, hooks `use-users/use-roles/use-branches.ts` |
| 5 | `PATCH /user/:id`: `reason` tuỳ chọn (USER.STATUS_CHANGED) | Hộp thoại Khoá/Mở khoá có ô lý do tuỳ chọn; contract `updateUserSchema.reason` | `user-status-dialog.tsx`, `api/contract/user.ts` |
| 6 | Khoá/ngừng/xoá người dùng → đăng xuất mọi thiết bị | Cảnh báo in đậm "**bị đăng xuất ngay khỏi mọi thiết bị**" trong hộp thoại khoá và xoá | `user-status-dialog.tsx`, `user-delete-dialog.tsx` |
| 7 | `GET /audit-log`: trường mới `event, severity, amount, branchIds, actorType, actorRoleCode, entityLabel, metadata, requestId`; `traceId` = UUID | Schema adapter + contract `AuditLog.be` đọc đủ trường mới (dòng cũ thiếu trường vẫn đọc được); `actor` null → "Hệ thống" | `api/adapters/be-audit-adapter.ts`, `api/contract/audit.ts` |
| 7b | Bộ lọc mới `event` (≤20), `severity` | Toolbar thêm ô chọn **nhiều sự kiện** (có tìm, chặn >20) và **mức độ tối thiểu**; lưu trên URL | `audit-logs-be-toolbar.tsx`, `audit-logs-be-table.tsx`, `routes/_authenticated/audit-logs/index.tsx`, `api/hooks/use-audit-logs.ts` |
| 7c | `search` cần `fromDate+toDate` (≤90 ngày) và ≥3 ký tự (bỏ dấu); không tìm trong before/after nữa | Kiểm trước ở FE (`auditSearchIssue`): chưa hợp lệ thì **không gửi từ khoá** + báo đỏ dưới toolbar. Tìm mà chưa chọn ngày → **tự đặt 30 ngày gần nhất** (toast báo). Placeholder đổi thành "Tìm mã chứng từ, đối tượng, lý do…" | `use-audit-logs.ts`, `audit-logs-be-toolbar.tsx` |
| 7d | `branch` null với dòng nhiều chi nhánh / toàn chuỗi | Cột/sheet hiện "**Nhiều chi nhánh (n)**" khi `branchIds` > 1, còn lại "Toàn hệ thống" | `audit-logs-columns.tsx`, `audit-log-detail-sheet.tsx` |
| 7e | Điều chỉnh kho: `after.lossValue` → `amount` | Tóm tắt và sheet hiện "Số tiền" từ `amount` (dòng cũ vẫn đọc `lossValue`) | `be-audit-describe.ts`, `audit-log-detail-sheet.tsx` |
| 7f | entityType mới (categories, manufacturers, units, shelf_locations, administration_routes, internal_use_types, branches, users, roles, price_books, drugs) | Thêm nhãn tiếng Việt; `users` đổi nhãn thành "Người dùng / khách" (nay gồm cả tài khoản nhân viên) | `be-audit-describe.ts` (`BE_AUDIT_ENTITY_LABELS`) |
| 7g | `metadata.changedFields` (chỉ tên trường) | Tóm tắt "Đổi: Địa chỉ, Email"; sheet có dòng "Trường đã đổi" + ghi chú "chỉ ghi tên trường, không lưu giá trị" | `be-audit-describe.ts` (`beChangedFields`), `audit-log-detail-sheet.tsx` |
| 7h | Endpoint mới `GET /audit-log/entity/:type/:id`, `GET /audit-log/:id` | Sheet chi tiết có nút "**Xem toàn bộ lịch sử của đối tượng này**" (cursor, Tải thêm). Hook `useAuditLogEntry(id)` cho `/:id` đã viết sẵn nhưng **chưa gắn vào màn nào** (chờ tính năng mở link trực tiếp) | `use-audit-logs.ts`, `audit-log-detail-sheet.tsx` |
| 7i | Danh mục 94 sự kiện | File nhãn tiếng Việt + nhóm + mức độ (đã đối chiếu đủ 94/94 với BE) | **mới** `api/adapters/be-audit-events.ts` |
| 7j | PM không còn thấy dòng toàn chuỗi | Không cần sửa logic; cập nhật đoạn mô tả phạm vi trên màn Nhật ký | `features/audit-logs/index.tsx` |
| 8 | `GET /security-events` (mới, `security-event:read`) | **Màn mới "Sự kiện bảo mật"** (`/security-events`): lọc loại (nhiều), kết quả, IP, khoảng ngày (≤90, kiểm trước), phân trang con trỏ; menu Hệ thống | **mới** `api/hooks/use-security-events.ts`, `features/security-events/index.tsx`, `routes/_authenticated/security-events/index.tsx`; `sidebar-data.ts`, `routeTree.gen.ts` |
| 8b | 2 mã quyền mới `security-event:read`, `internal-use-type:manage` | Thêm vào danh mục quyền FE (đã diff toàn bộ danh mục với BE: khớp) + 2 module mới | `api/contract/permission.ts` |
| 9 | `POST /order/:id/void` body `{ reason, refundAmount, refundMethod }`; đơn 0đ không gửi tiền | **Hộp thoại mới** cho chế độ BE: Số tiền đã hoàn (mặc định = tổng đơn), Hình thức hoàn (Tiền mặt/Chuyển khoản/Thẻ, mặc định theo cách khách trả), Lý do bắt buộc; kiểm 0 < x ≤ tổng; hoàn thiếu thì cảnh báo vàng; đơn 0đ ẩn 2 ô tiền | **mới** `features/sales-orders/components/sales-orders-void-be-dialog.tsx`; `sales-orders-void-dialog.tsx`, `api/hooks/orders-be-api.ts`, `use-sales-orders.ts` |
| 9b | Chi tiết đơn có `payments[].kind` (`PAYMENT`/`REFUND`) | Adapter đọc `kind`; hình thức thu lấy từ lượt **THU** đầu tiên (không lấy nhầm lượt hoàn); chi tiết hoá đơn có mục "**Lịch sử thu / hoàn tiền**" (+ xanh / − đỏ) | `api/adapters/be-order-adapter.ts`, `api/contract/sales-order.ts` (`paymentEntrySchema`, `paymentHistory`), `sales-order-be-info-rows.tsx` |
| 10 | POS: bỏ giảm giá, gửi `discountAmount` → 400 | Payload tạo/sửa dòng đơn **không bao giờ gửi `discountAmount`**; chế độ BE ẩn dòng "Giảm giá" ở khung thanh toán, khoá sửa giá/giảm giá từng dòng (chỉ hiện giá), giảm giá tính = 0 | `api/adapters/be-order-payload.ts`, `features/pos/lib/use-pos-sale.ts`, `use-be-checkout.ts`, `components/pos-payment-panel.tsx`, `cart-line-row.tsx` |
| 11 | Bảng giá: "giá gốc" chỉ bảng xem được, sai → 403 1506 | **Không cần sửa**: dropdown lấy từ `GET /price-book` mà BE đã lọc `listVisible`; lỗi lưu đã toast nguyên câu BE | — |
| 12 | Trả NCC: lỗi 1002 (giá trả > giá nhập, vượt công nợ), 1602 (lô NCC khác) | **Không cần sửa**: editor đã toast nguyên câu BE (`purchase-return-editor-actions.tsx` `onError`) | — |
| 13 | Loại xuất nội bộ: thêm/sửa/xoá cần `internal-use-type:manage` | Hook `useCanManageInternalUseTypes()` (BE: quyền mới; mock: giữ quyền cũ) thay cho `stock-adjustment:create` ở 2 chỗ mở hộp quản lý | `api/hooks/use-internal-use-types.ts`, `internal-use-type-select.tsx`, `internal-uses-filter-panel.tsx` |
| 14 | Trả NCC: giá trả mặc định = min(giá vốn lô, giá phiếu nhập) | **Không đổi API**, FE không cần sửa (số tiền sau khi lưu có thể thấp hơn trước — là đúng) | — |

## Thành phần dùng chung mới

- `src/components/actor-filter.tsx` — ô **"Người thực hiện"** (BE lọc `actorId`), dùng ở màn Nhật ký và Sự kiện bảo
  mật. Danh sách nhân viên **nhóm theo chi nhánh**, tìm được theo tên người lẫn tên chi nhánh (không dấu).
  - Màn Nhật ký: **phụ thuộc ô chi nhánh** — chọn chi nhánh thì chỉ còn nhân viên chi nhánh đó + người toàn chuỗi
    (ADMIN, `branchId` null); đổi chi nhánh mà người đang chọn ngoài phạm vi mới thì tự bỏ chọn. PM bị khoá chi
    nhánh mình nên chỉ thấy nhân viên chi nhánh mình. Lưu trên URL (`?actorId=`).
  - Màn Sự kiện bảo mật: BE không lọc sự kiện theo chi nhánh nên không có ô chi nhánh riêng; chọn nhân viên trong
    danh sách đã nhóm theo chi nhánh.
  - Nguồn danh sách: `useUserLookup` (tối đa 100 người dùng đầu, có cache). Chuỗi > 100 nhân viên thì cần đổi sang
    tìm phía server. Không có `user:read` → ô tự ẩn.

- `src/components/reason-field.tsx` — ô "Lý do" ghi nhật ký (≤500 ký tự, bộ đếm, chế độ bắt buộc/tuỳ chọn). Dùng ở
  đổi quyền vai trò, xoá người dùng/vai trò/chi nhánh, khoá người dùng, huỷ hoá đơn đã thu. Thao tác mới cần lý do
  ghi nhật ký thì dùng lại component này.

## Sửa kèm (lỗi có sẵn phát hiện khi làm)

- `audit-logs-be-table.tsx`: so mã lỗi `=== 1506` (số) trong khi `getApiError().code` là **tên** (`toFeApiError` đổi
  số → tên qua `be-error-code-names.ts`) → thông báo "Chi nhánh ngoài phạm vi" không bao giờ hiện. Đã đổi sang
  `'BRANCH_ACCESS_DENIED'` (cũng bớt 1 lỗi `tsc`).

## Sửa sau khi chạy thử (ảnh `docs/images/image.png`)

- **Toolbar Nhật ký bị giãn dọc** khi các ô lọc tràn sang dòng 2: toolbar có `flex-1` trong khung cột cũng `flex-1`
  (cao cả trang) → trình duyệt chia chiều cao trống cho các dòng (`align-content: stretch`). Đổi `flex-1` →
  `w-full` + `sm:content-start` (`audit-logs-be-toolbar.tsx`).
- **Cột "Thay đổi" hiện mã thô `GOODS_RECEIPT.STATUS_CHANGED`**: migration v2.1 của BE tự gán event cho dòng nhật ký
  CŨ theo công thức `<LOẠI>.<CREATED|UPDATED|DELETED|STATUS_CHANGED>` → sinh mã ngoài danh mục 94 event.
  `auditEventLabel` nay ghép "Động từ + đối tượng" cho mã lạ (vd "Đổi trạng thái phiếu nhập"); không ghép được thì
  giữ mã. Các mã cũ này không có trong ô lọc sự kiện.
- "Người thực hiện: Hệ thống" ở phiếu nhập seed là **đúng**: dữ liệu do script seed ghi bằng `SYSTEM_ACTOR_ID`,
  migration đánh `actorType = SYSTEM`.

## Kiểm tra đã chạy

- **Test mới (đều qua):**
  - `src/api/adapters/be-audit-adapter.test.ts` — đọc trường v2.1, dòng cũ thiếu trường, actor hệ thống,
    `changedFields`, `amount`; luật tìm kiếm `auditSearchIssue`.
  - `src/features/sales-orders/components/sales-orders-void-be-dialog.test.ts` — luật số tiền hoàn.
  - `src/components/actor-filter.test.ts` — lọc nhân viên theo chi nhánh (kèm người toàn chuỗi).
  - `src/api/adapters/be-order-payload.test.ts` — sửa: không còn `discountAmount`; thêm ca "giỏ còn giảm giá vẫn
    không gửi".
- **Toàn bộ test (`vitest --browser.headless`):** 26 test fail ở 8 file
  (`client`, `contract`, `sign-out-dialog`, `user-auth-form`, `authz`, `mocks/handlers/auth`,
  `mocks/handlers/branches`, `auth-store`). Đã chạy cùng bộ test trên **HEAD sạch** (git worktree): fail **đúng 26
  test đó** → lỗi có sẵn từ trước (test cũ chưa theo kịp phiên đăng nhập cookie), không do lần sửa này.
- **`tsc -b`:** 43 lỗi, trước khi sửa là 44 (bớt 1 nhờ sửa mã 1506); không có lỗi mới.
- **ESLint** trên mọi file đổi: chỉ còn 3 lỗi có sẵn ở `use-sales-orders.ts` (import trùng, `console`) — đã đối
  chiếu HEAD có y nguyên.
- **Chưa chạy thử trên giao diện thật với BE** — cần người kiểm tra theo mục dưới.

## Gợi ý kiểm thử tay (BE nhánh `feat/audit-v21`)

1. Điều chuyển: tạo phiếu không nhập lý do → bị chặn; phiếu PENDING cũ không có lý do → nút Gửi hàng bị khoá.
2. Người dùng: đổi vai trò → phải nhập lý do; khoá/xoá → thấy cảnh báo đăng xuất; xem nhật ký có `USER.ROLE_CHANGED`
   mức "Cần soát" kèm lý do.
3. Vai trò (đăng nhập SUPER_ADMIN): sửa quyền → hộp xác nhận liệt kê Thêm/Bỏ, bắt buộc lý do.
4. Nhật ký: lọc theo sự kiện/mức độ; gõ từ khoá khi chưa chọn ngày → tự đặt 30 ngày; từ khoá 2 ký tự → báo lỗi
   đỏ; mở chi tiết → "Xem toàn bộ lịch sử".
5. Sự kiện bảo mật: đăng nhập sai vài lần bằng tài khoản khác rồi xem màn.
6. POS: không còn ô giảm giá, không sửa được giá dòng; thanh toán bình thường.
7. Hoá đơn đã thu → Huỷ: hoàn đủ / hoàn thiếu / đơn 0đ; xem chi tiết đơn có dòng "Hoàn tiền".
8. PM/nhân viên: không thấy nút Tạo/Thêm loại xuất nội bộ; ADMIN thấy.

## Việc còn để ngỏ

- `GET /audit-log/:id`: hook `useAuditLogEntry` có sẵn, chưa có màn dùng (mở chi tiết nhật ký từ link).
- Màn "Sự kiện bảo mật" chỉ có ở chế độ BE thật; chế độ mock không có handler cho `/security-events`.
- Nhật ký/sự kiện bảo mật ghi **trước** bản sửa BE có thể còn SĐT khách đầy đủ hoặc `idNumber`/email NCC thô (BE đã
  ghi nhận, chỉ là dữ liệu dev) — môi trường thật dùng DB mới.
