/** Số tiền làm tròn tới đồng, dấu chấm hàng nghìn kiểu Việt Nam ("1.200.000"). */
export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
