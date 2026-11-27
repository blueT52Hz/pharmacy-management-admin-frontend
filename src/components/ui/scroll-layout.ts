/**
 * Mẫu "đầu/cuối cố định, thân cuộn" cho Dialog/Sheet. Base DialogContent/SheetContent có overflow-y-auto; nếu không
 * chặn, phần tử absolute trong thân (sr-only, input ẩn của Radix) bám vào khung ngoài làm nó cuộn theo thân.
 * Khung ngoài: overflow-hidden. Thân: relative (neo phần tử absolute) + min-h-0 flex-1 overflow-y-auto.
 */
export const SCROLL_DIALOG_CONTENT =
  'flex max-h-[96svh] flex-col gap-0 overflow-hidden p-0'
export const SCROLL_SHEET_CONTENT = 'flex flex-col overflow-hidden'
export const SCROLL_BODY = 'relative min-h-0 flex-1 overflow-y-auto'
