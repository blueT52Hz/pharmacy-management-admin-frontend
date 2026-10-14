/**
 * Rải một số tiền vào các khoản còn nợ theo thứ tự (phiếu cũ trước).
 * Trả về số trả cho từng khoản; tổng không vượt Σ remainings.
 */
export function fifoAllocate(amount: number, remainings: number[]): number[] {
  let left = Math.max(0, amount)
  return remainings.map((r) => {
    const take = Math.min(left, Math.max(0, r))
    left -= take
    return take
  })
}
