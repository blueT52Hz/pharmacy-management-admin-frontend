# Đánh giá hiệu năng & độ chịu tải — màn Nhật ký thao tác khi lọc (05/11/2026)

Phạm vi: màn Nhật ký (FE `features/audit-logs`, BE `GET /audit-log`) sau khi đồng bộ audit v2.1 và thêm ô lọc
sự kiện / mức độ / người thực hiện. Màn Sự kiện bảo mật dùng cùng mẫu truy vấn nhưng bảng nhỏ hơn nhiều, không đo riêng.

## 1. Cách đo

- **Số liệu có sẵn của BE** (`Backend-NestJS/.../docs/ends/2026-11-04-audit-v21-gd2.md`, `gd4.md`): pgbench 12 kịch
  bản trên 2.000.000 dòng, 10 kết nối; autocannon HTTP `GET /audit-log`.
- **Đo bổ sung lần này** (BE chưa đo): dựng lại DB riêng `audit_bench` theo đúng quy trình
  `scripts/bench/audit-bench.sql` (2.000.000 dòng, 1,16 GB, 7 chi nhánh 40/25/15/10/5/4/1 %). Seed của BE gán MỘT
  người thực hiện cho mọi dòng → phân bố lại: 30 nhân viên/chi nhánh, 5 quản trị toàn chuỗi, 1 nhân viên chỉ 50 dòng
  (216 người). Đo `EXPLAIN (ANALYZE, BUFFERS)` (cache nóng) và pgbench 10/50 kết nối, 15 giây/kịch bản. Đo xong đã
  `dropdb audit_bench`; DB dev `appdb` không bị đụng.
- Máy: 12 lõi, PostgreSQL 18 trong Docker cấu hình mặc định. Câu SQL đo = câu Prisma sinh cho trang 50 dòng
  (`ORDER BY "createdAt" DESC, id DESC LIMIT 51`, đủ cột).
- **Quy ước quy mô (giả định để đọc số):** 2 triệu dòng ≈ 1 năm nhật ký của chuỗi ~7 chi nhánh (~5.500 thao tác
  ghi/ngày). Chuỗi lớn hơn → nhân tương ứng.

## 2. Kết quả

### 2.1 Truy vấn đơn lẻ (1 người)

| Kịch bản lọc | Thời gian | Kế hoạch | Ghi chú |
|---|---|---|---|
| ADMIN xem 50 dòng mới nhất (BE đo) | p95 0,2 ms | index `createdAt,id` | |
| PM chi nhánh 1 % (BE đo) | p95 2,2 ms | index + filter | |
| Lọc event + mức độ (BE đo) | p95 1,4 ms | | |
| Tìm từ khoá phổ biến, 90 ngày, PM CN 1 % (BE đo, chậm nhất của BE) | p95 19 ms | trigram ∧ GIN chi nhánh | |
| **Người thực hiện** (nhân viên CN lớn) | 0,3 ms | index `actorId,createdAt` | mới đo |
| Người thực hiện ít thao tác (50 dòng) | 0,4 ms | index `actorId` | mới đo |
| PM CN 1 % + người thực hiện | 4,7 ms | | mới đo |
| PM CN 1 % + mức "Cần soát" | 35 ms | GIN chi nhánh, lọc bỏ 21 nghìn dòng | mới đo |
| PM CN lớn 40 % + "Cần soát" | 6 ms | index thời gian, dừng sớm | mới đo |
| Loại đối tượng không có dòng nào | 0,03 ms | index `entityType` | mới đo |
| **Lọc ra 0 dòng, không có index hợp: hành động "Xoá" + CN lớn** | **163 ms** | **quét toàn bảng song song** | mới đo |
| Lọc ra 0 dòng: "Cần soát" + "Xoá" toàn bảng | 123 ms | quét toàn bảng | mới đo |
| Như trên nhưng giới hạn 30 ngày | 127 ms | vẫn quét toàn bảng (planner không dùng index thời gian) | mới đo |

### 2.2 Nhiều người cùng lúc (pgbench)

| Kịch bản | 10 kết nối | 50 kết nối |
|---|---|---|
| Lọc theo người thực hiện (người ngẫu nhiên) | 544 tps, p50 18 ms, p95 28 ms | 571 tps, p50 86 ms, p95 179 ms |
| PM CN 1 % + "Cần soát" | 221 tps, p50 45 ms, p95 50 ms | 258 tps, p50 198 ms, p95 240 ms |
| **Lọc ra 0 dòng (quét toàn bảng)** | **12 tps, p50 0,70 s, p95 1,43 s** | **12 tps, p50 4,6 s, p95 5,5 s** |

Tầng HTTP (BE đo, server ép 1 lõi): `GET /audit-log?limit=20` ~250 req/s, p50 ~28 ms.

## 3. Đánh giá

**Tải vừa (khoảng ≤ 10–20 người xem nhật ký cùng lúc — thực tế chuỗi vài chục chi nhánh, chỉ ADMIN/PM vào màn):**
đạt. Mọi thao tác lọc thông thường (chi nhánh, người thực hiện, sự kiện, mức độ, tìm từ khoá có ngày) trả trong vài
chục ms ở DB; người dùng cảm nhận chủ yếu là độ trễ mạng + Node (~30 ms).

**Tải lớn (≥ 50 người lọc đồng thời, hoặc dữ liệu nhiều năm):**
- Lọc thông thường vẫn ổn: p95 < 250 ms ở 50 kết nối DB.
- **Điểm nghẽn duy nhất đáng lo: tổ hợp lọc ra rất ít / 0 dòng mà không có index phù hợp** (hành động + mức độ +
  chi nhánh lớn, …). Mỗi câu quét cả bảng (~1,1 GB); DB chỉ phục vụ ~12 câu như vậy/giây **cho toàn hệ thống**.
  Vài người bấm thử tổ hợp "không ra gì" là đủ làm chậm 0,7–5 giây cho mọi người dùng nhật ký, và tranh tài nguyên
  với bán hàng/nhập kho vì chung DB. Thời gian tăng tuyến tính theo kích thước bảng (2 năm dữ liệu → gấp đôi).
- Lọc theo người thực hiện ở 50 kết nối: p50 tăng 18 → 86 ms do đọc ngẫu nhiên 51 trang heap/câu (dòng của một người
  rải khắp bảng) — vẫn chấp nhận được.

**Yếu tố phía FE làm tăng tải (đã kiểm trong code):**

| # | Hiện trạng FE | Ảnh hưởng | Mức |
|---|---|---|---|
| F1 | Không truyền `signal` huỷ request khi đổi bộ lọc (`useAuditLogFeed` gọi `api.get` không có `signal`) | Đổi lọc liên tục → các câu cũ (kể cả câu quét toàn bảng) vẫn chạy hết trên BE | Cao khi tải lớn |
| F2 | Ô "Sự kiện" chọn nhiều: mỗi lần tích 1 mục gọi BE ngay | Chọn 5 sự kiện = 5 request | Trung bình |
| F3 | Bản build PROD: `refetchOnWindowFocus` bật + feed `staleTime: 0` | Quay lại tab là tải lại **mọi trang đã "Tải thêm"** (10 trang = 10 request) | Trung bình |
| F4 | Retry mặc định tới 3 lần cho lỗi ≠ 401/403 (kể cả timeout/5xx) | Khi BE quá tải, retry nhân tải lên (retry storm) | Trung bình |
| F5 | "Tải thêm" cộng dồn dòng vào DOM, không ảo hoá | Trình duyệt chậm khi > vài nghìn dòng; không ảnh hưởng BE | Thấp |
| F6 | Ô người thực hiện lấy tối đa 100 người dùng | Không ảnh hưởng tải; chuỗi > 100 nhân viên sẽ thiếu tên | Thấp |

Điểm tốt: tìm từ khoá chỉ gửi khi Enter/rời ô và đã được FE kiểm điều kiện (≥ 3 ký tự, ≤ 90 ngày) nên không có request
lỗi 1002; phân trang con trỏ nên trang sâu vẫn nhanh; lịch sử đối tượng chỉ tải khi bấm.

## 4. Đề xuất (theo thứ tự hiệu quả / công sức)

**FE — ĐÃ LÀM (05/11/2026):**
1. **Huỷ request cũ khi đổi lọc (F1):** `useAuditLogFeed`, `useAuditEntityHistory`, `useAuditLogEntry`,
   `useSecurityEventFeed` truyền `signal` của React Query vào `api.get`. Request bị huỷ không có `response` nên không
   kích hoạt refresh token / toast lỗi toàn cục. Lưu ý: chỉ huỷ phía trình duyệt; câu SQL đang chạy trên BE vẫn
   chạy hết nếu BE không xử lý huỷ → vẫn cần mục BE 1.
2. **Debounce ô "Sự kiện" 400 ms (F2):** `EventFilter` trong `audit-logs-be-toolbar.tsx` giữ bản nháp tại chỗ, chỉ
   ghi vào bộ lọc (URL → gọi BE) khi ngừng tích 400 ms. "Bỏ lọc"/F5 thì nháp theo URL.
3. **Không tự tải lại khi quay lại tab (F3):** các feed trên đặt `refetchOnWindowFocus: false`. Thêm nút **"Làm mới"**
   ở màn Nhật ký và Sự kiện bảo mật: `resetQueries` đúng key → chỉ tải lại **trang đầu** (không tải lại mọi trang đã
   "Tải thêm" như `refetch()`).
4. **Retry có giới hạn (F4):** `feedRetry` (`api/hooks/use-audit-logs.ts`): lỗi 4xx và request đã huỷ không thử lại;
   lỗi mạng/5xx thử lại đúng 1 lần. Chỉ áp cho các feed trên — chính sách retry toàn cục của app (`main.tsx`) giữ
   nguyên. Test: `src/api/hooks/feed-retry.test.ts`.

Còn lại phía FE (chưa làm, mức thấp): F5 (ảo hoá bảng khi > vài nghìn dòng), F6 (ô người thực hiện > 100 nhân viên).

**BE (cần bên BE quyết):**
1. `SET LOCAL statement_timeout` (vd 3 s) cho câu đọc nhật ký → một câu xấu không giữ DB quá lâu; trả lỗi rõ
   "Bộ lọc quá rộng, hãy chọn khoảng ngày".
2. Với lọc không có `search` mà gồm `action`/`severity` và không có ngày: mặc định giới hạn khoảng ngày (vd 90 ngày)
   hoặc bắt buộc như `search`. Đo thực tế cho thấy chỉ giới hạn ngày chưa đủ (planner vẫn quét toàn bảng ở kịch bản N)
   → cần thêm mục 3.
3. Index gộp cho tổ hợp hay dùng mà đang quét toàn bảng, vd `(action, "createdAt" DESC)` hoặc index một phần
   `WHERE severity >= 1` — đo lại bằng `scripts/bench` trước khi thêm (index làm chậm ghi nhật ký trong transaction
   nghiệp vụ).
4. Về lâu dài (nhiều năm dữ liệu): phân vùng `audit_logs` theo tháng; D15 (tách sang Elasticsearch) nếu p95 tìm kiếm
   > 300 ms như BE đã ghi.

## 5. Giới hạn của lần đánh giá

- Chỉ đo tầng DB + số HTTP có sẵn của BE; chưa đo đầu-cuối (trình duyệt → Node → DB) với nhiều người dùng thật.
- PostgreSQL cấu hình mặc định trong Docker, cùng máy với pgbench; server thật (shared_buffers lớn hơn, đĩa nhanh hơn)
  sẽ khác số tuyệt đối, nhưng **tỉ lệ** (quét toàn bảng chậm hơn câu có index hàng nghìn lần) vẫn giữ.
- Phân bố người thực hiện là giả lập đều trong chi nhánh; thực tế lệch (vài người thao tác nhiều) sẽ làm lọc theo
  người phổ biến nhanh hơn, người ít thao tác không đổi (đều dùng index).
