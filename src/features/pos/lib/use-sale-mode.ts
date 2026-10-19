import { useState } from 'react'

export type SaleMode = 'quick' | 'normal'

const KEY = 'pos_sale_mode'

function readMode(): SaleMode {
  try {
    return localStorage.getItem(KEY) === 'quick' ? 'quick' : 'normal'
  } catch {
    return 'normal'
  }
}

/** Chế độ Bán nhanh / Bán thường — nhớ lựa chọn lần trước trên máy này như KiotViet. */
export function useSaleMode() {
  const [mode, setModeState] = useState<SaleMode>(readMode)
  const setMode = (m: SaleMode) => {
    setModeState(m)
    try {
      localStorage.setItem(KEY, m)
    } catch {
      // Trình duyệt chặn lưu trữ: vẫn đổi chế độ, chỉ không nhớ qua lần sau.
    }
  }
  return [mode, setMode] as const
}
