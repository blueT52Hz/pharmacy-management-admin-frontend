/** Ngưỡng cảnh báo hạn dùng, tính theo ngày. Chốt ở spec §6. */
export const EXPIRY_THRESHOLDS = { info: 90, warning: 60, critical: 30 } as const

export type ExpiryStatus = 'expired' | 'critical' | 'warning' | 'info' | 'ok'

export const EXPIRY_LABELS: Record<ExpiryStatus, string> = {
  expired: 'Đã hết hạn',
  critical: 'Cận hạn nghiêm trọng',
  warning: 'Cận hạn',
  info: 'Sắp đến hạn',
  ok: 'Còn hạn',
}

/** Số ngày còn lại tới hạn dùng. Âm nghĩa là đã quá hạn. */
export function daysUntilExpiry(expDate: string, today = new Date()): number {
  const exp = new Date(`${expDate}T00:00:00`)
  const base = new Date(
    today.getFullYear(), today.getMonth(), today.getDate()
  )
  return Math.round((exp.getTime() - base.getTime()) / 86_400_000)
}

export function expiryStatus(expDate: string, today = new Date()): ExpiryStatus {
  const d = daysUntilExpiry(expDate, today)
  // Hết hạn tính từ 0: hôm nay là ngày hết hạn thì KHÔNG bán nữa.
  if (d <= 0) return 'expired'
  if (d <= EXPIRY_THRESHOLDS.critical) return 'critical'
  if (d <= EXPIRY_THRESHOLDS.warning) return 'warning'
  if (d <= EXPIRY_THRESHOLDS.info) return 'info'
  return 'ok'
}

/** Class Tailwind cho badge, dùng chung ở mọi màn hình để màu nhất quán. */
export const EXPIRY_BADGE_CLASS: Record<ExpiryStatus, string> = {
  expired: 'bg-destructive/15 text-destructive border-destructive/30',
  critical: 'bg-destructive/10 text-destructive border-destructive/20',
  warning: 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400',
  info: 'bg-muted text-muted-foreground',
  ok: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
}

export const isExpired = (expDate: string, today = new Date()) =>
  expiryStatus(expDate, today) === 'expired'
