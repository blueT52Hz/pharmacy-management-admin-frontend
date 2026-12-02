/**
 * Class dùng chung cho màn bảng "không cuộn trang": header, tiêu đề, thanh lọc và phân trang đứng yên, chỉ thân bảng
 * cuộn. Dùng kèm `<Main fixed>`; các khối cha của khung bảng phải là cột flex có `min-h-0`.
 * Màn hẹp (điện thoại) không đủ chiều cao nên cho cả trang cuộn, bảng giữ chiều cao tối thiểu.
 */
export const FIXED_PAGE_MAIN_CLASS =
  'gap-3 px-3 py-3 max-md:overflow-y-auto @3xl/content:px-4 @5xl/content:px-4'

/** Khung viền quanh bảng; đi cùng `containerClassName='h-full overflow-auto'` trên `Table`. */
export const FIXED_TABLE_FRAME_CLASS =
  'min-h-0 flex-1 overflow-hidden rounded-md border max-md:min-h-[65svh] max-md:flex-none'

/** Tiêu đề bảng dính trên cùng: nền đặc để che thân bảng, kẻ viền bằng inset shadow vì border không vẽ khi sticky. */
export const STICKY_TABLE_HEADER_CLASS =
  'sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'
