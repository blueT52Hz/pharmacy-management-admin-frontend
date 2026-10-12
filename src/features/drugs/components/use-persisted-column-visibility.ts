import { useState } from 'react'
import type { OnChangeFn, VisibilityState } from '@tanstack/react-table'

/** Nhớ cột bật/tắt trong localStorage. Storage lỗi (private mode) → dùng mặc định. */
export function usePersistedColumnVisibility(key: string, defaults: VisibilityState) {
  const [state, setState] = useState<VisibilityState>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? { ...defaults, ...(JSON.parse(raw) as VisibilityState) } : defaults
    } catch {
      return defaults
    }
  })
  const onChange: OnChangeFn<VisibilityState> = (updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        /* bỏ qua: không lưu được thì chỉ mất lựa chọn khi reload */
      }
      return next
    })
  }
  return [state, onChange] as const
}
