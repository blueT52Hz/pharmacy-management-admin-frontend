/** Màn bán KiotViet in tiền dạng "61,000" (dấu phẩy, không ký hiệu ₫). */
const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export const posMoney = (n: number) => fmt.format(n)

/** Gợi ý mệnh giá khi khách trả tiền mặt (61,000 → 61k 62k 65k 70k 80k 100k 200k 500k). */
export function cashSuggestions(total: number): number[] {
  if (total <= 0) return []
  const steps = [1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000]
  const out: number[] = []
  for (const s of steps) {
    const v = Math.ceil(total / s) * s
    if (!out.includes(v)) out.push(v)
  }
  return out.slice(0, 8)
}
