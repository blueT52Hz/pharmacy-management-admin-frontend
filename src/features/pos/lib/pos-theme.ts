import { useEffect } from 'react'

/**
 * Thông số màn bán KiotViet (đo bằng devtools ở 1904×945): xanh #0070f4, chữ
 * Roboto 17px, chữ nhỏ ~14px, số tiền lớn 19.5px. Tailwind v4 đọc cỡ chữ qua
 * biến --text-*, nên đặt lại biến là mọi text-sm/xs/lg của màn bán theo đúng KiotViet.
 */
export const POS_THEME = {
  '--primary': '#0070f4',
  '--primary-foreground': '#ffffff',
  '--ring': '#0070f4',
  '--text-xs': '0.875rem',
  '--text-sm': '1.064rem',
  '--text-base': '1.064rem',
  '--text-lg': '1.216rem',
} as React.CSSProperties

export const POS_FONT = 'Roboto, Helvetica, Arial, sans-serif'
const FONT_LINK_ID = 'pos-roboto-font'

/**
 * Gắn thông số KiotViet lên <html>/<body> trong lúc màn bán đang mở: popover, menu,
 * hộp thoại render qua portal ra ngoài cây màn bán nên style cục bộ không tới được.
 * Rời màn bán thì gỡ ra, các trang quản trị giữ theme gốc.
 */
export function usePosTheme() {
  useEffect(() => {
    const root = document.documentElement
    const entries = Object.entries(POS_THEME) as [string, string][]
    for (const [k, v] of entries) root.style.setProperty(k, v)
    const prevFont = document.body.style.fontFamily
    document.body.style.fontFamily = POS_FONT
    // Roboto là font của KiotViet; tải một lần, giữ lại cho lần mở sau.
    if (!document.getElementById(FONT_LINK_ID)) {
      const link = document.createElement('link')
      link.id = FONT_LINK_ID
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap'
      document.head.appendChild(link)
    }
    return () => {
      for (const [k] of entries) root.style.removeProperty(k)
      document.body.style.fontFamily = prevFont
    }
  }, [])
}
