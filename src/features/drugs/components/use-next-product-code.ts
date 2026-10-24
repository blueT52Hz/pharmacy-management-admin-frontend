import { useDrugs } from '@/api/hooks/use-drugs'

/**
 * Mã kế tiếp dạng `SPxxxx`: số cuối lớn nhất trong các mã đã có + 1, đệm 4 chữ số.
 * Bỏ qua đuôi số quá dài (mã vạch/số đăng ký lỡ làm mã) để không đẩy gợi ý lên số khổng lồ.
 */
export function suggestNextProductCode(codes: string[]): string {
  let max = 0
  for (const code of codes) {
    const m = /(\d{1,6})$/.exec(code.trim())
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `SP${String(max + 1).padStart(4, '0')}`
}

/** Mã gợi ý từ danh sách hàng mock đã nạp từ BE (kể cả hàng ngừng kinh doanh). */
export function useNextProductCode(): string {
  const { data } = useDrugs({ page: 1, pageSize: 1000, statuses: ['active', 'inactive'] })
  return suggestNextProductCode((data?.items ?? []).map((d) => d.code))
}
