import { formatVnDateTime } from '@/lib/vn-time'

/**
 * dd/MM/yyyy HH:mm theo giờ Việt Nam (như KiotViet). Rỗng/sai → '—'.
 * Chuỗi chỉ-ngày ('YYYY-MM-DD', phiếu cũ) hiểu là 00:00 giờ VN.
 */
export const formatDocDateTime = (iso?: string) => formatVnDateTime(iso)
