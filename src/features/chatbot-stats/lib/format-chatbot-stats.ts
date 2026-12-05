/** USD 4 chữ số thập phân; khoản khác 0 nhưng quá nhỏ vẫn cho thấy là có tốn. */
export function formatUsd(value: number): string {
  if (value > 0 && value < 0.0001) return '< $0.0001'
  return `$${value.toFixed(4)}`
}

export function formatTokens(value: number): string {
  if (value < 1000) return String(value)
  if (value < 1_000_000) return `${(value / 1000).toFixed(1)}K`
  return `${(value / 1_000_000).toFixed(1)}M`
}

/** Phần trăm làm tròn; mẫu bằng 0 thì chưa có gì để tính. */
export function formatRate(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : '-'
}
