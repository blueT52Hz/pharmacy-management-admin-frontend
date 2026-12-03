/** Màu ô ảnh giữ chỗ của hàng chưa có ảnh — xoay vòng như KiotViet. */
const TILE_COLORS = ['text-sky-400', 'text-pink-400', 'text-emerald-400', 'text-violet-400', 'text-amber-400', 'text-orange-400']

export const tileColor = (index: number) => TILE_COLORS[index % TILE_COLORS.length]
