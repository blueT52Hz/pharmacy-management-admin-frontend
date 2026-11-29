import { z } from 'zod'

/** Loại kiểm soát đặc biệt của thuốc (BE `drugs.specialControlType`, smallint 0..6). 0 = không kiểm soát. */
export const specialControlTypeSchema = z.number().int().min(0).max(6)
export type SpecialControlType = z.infer<typeof specialControlTypeSchema>

export const SPECIAL_CONTROL_TYPE_LABELS: Record<number, string> = {
  0: 'Không',
  1: 'Gây nghiện',
  2: 'Hướng thần',
  3: 'Tiền chất',
  4: 'Độc',
  5: 'Cấm dùng trong một số ngành/lĩnh vực',
  6: 'Phóng xạ',
}

export const SPECIAL_CONTROL_TYPE_OPTIONS = Object.entries(SPECIAL_CONTROL_TYPE_LABELS).map(([value, label]) => ({
  value: Number(value),
  label,
}))

/** Tên loại kiểm soát; 0 / thiếu → null (thuốc không thuộc diện kiểm soát). */
export function specialControlTypeName(value?: number | null): string | null {
  return value ? (SPECIAL_CONTROL_TYPE_LABELS[value] ?? String(value)) : null
}
