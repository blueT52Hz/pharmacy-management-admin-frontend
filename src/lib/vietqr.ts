/**
 * Ảnh VietQR (quick link của vietqr.io). Số tài khoản, tên chủ tài khoản, số tiền và nội dung được gửi tới dịch vụ đó
 * để sinh ảnh. Nội dung tối đa 50 ký tự, không ký tự đặc biệt - mã đơn `HD…` đáp ứng.
 */
export function vietQrUrl(p: {
  bankCode: string
  accountNumber: string
  accountHolder: string
  amount: number
  content: string
}): string {
  const query = new URLSearchParams({
    amount: String(Math.round(p.amount)),
    addInfo: p.content,
    accountName: p.accountHolder,
  })
  return `https://img.vietqr.io/image/${encodeURIComponent(p.bankCode)}-${encodeURIComponent(p.accountNumber)}-qr_only.svg?${query}`
}

/** Ngân hàng chọn được ở Cài đặt > Thanh toán; `code` là mã VietQR dùng trong đường dẫn ảnh. */
export const VN_BANKS: readonly { code: string; name: string }[] = [
  { code: 'VCB', name: 'Vietcombank' },
  { code: 'ICB', name: 'VietinBank' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'VBA', name: 'Agribank' },
  { code: 'MB', name: 'MB Bank' },
  { code: 'TCB', name: 'Techcombank' },
  { code: 'ACB', name: 'ACB' },
  { code: 'VPB', name: 'VPBank' },
  { code: 'TPB', name: 'TPBank' },
  { code: 'STB', name: 'Sacombank' },
  { code: 'HDB', name: 'HDBank' },
  { code: 'VIB', name: 'VIB' },
  { code: 'SHB', name: 'SHB' },
  { code: 'MSB', name: 'MSB' },
  { code: 'OCB', name: 'OCB' },
  { code: 'SEAB', name: 'SeABank' },
  { code: 'EIB', name: 'Eximbank' },
  { code: 'LPB', name: 'LPBank' },
  { code: 'ABB', name: 'ABBANK' },
  { code: 'NAB', name: 'Nam A Bank' },
  { code: 'BAB', name: 'Bac A Bank' },
  { code: 'PVCB', name: 'PVcomBank' },
  { code: 'CAKE', name: 'CAKE by VPBank' },
]
