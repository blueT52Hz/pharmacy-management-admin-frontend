import { createContext, useContext } from 'react'

/**
 * Đánh dấu "đang nằm trong Dialog/Sheet/AlertDialog". Các lớp này khoá cuộn cả trang (react-remove-scroll):
 * popover portal ra <body> nằm ngoài vùng được cuộn → lăn chuột trên danh sách của nó bị chặn.
 * Popover đọc cờ này để tự bật `modal` (thành lớp khoá cuộn trên cùng, danh sách của nó cuộn lại được).
 */
export const InsideModalContext = createContext(false)

export const useInsideModal = () => useContext(InsideModalContext)
