/**
 * Class cho <TableHeader> của bảng danh sách cuộn bên trong (Table containerClassName='h-full overflow-auto'):
 * đầu bảng dính khi cuộn, nền xám nhạt đặc (không lộ dòng bên dưới), viền dưới bằng shadow để không mất khi dính.
 * Cùng khuôn với bảng Xuất hủy, Kiểm kho, Hàng hóa.
 */
export const STICKY_TABLE_HEADER_CLASS =
  'sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'

/** Class cho <TableHead> đi kèm. */
export const STICKY_TABLE_HEAD_CELL_CLASS = 'text-muted-foreground h-10 text-xs font-semibold'
