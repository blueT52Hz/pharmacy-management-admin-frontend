import { useEffect, useRef, useState } from 'react'
import { useWatch, type FieldValues, type UseFormReturn } from 'react-hook-form'

export type SettingsEdit<T> = {
  editing: boolean
  /** Đang sửa và có ít nhất một ô khác giá trị đang lưu. */
  isDirty: boolean
  startEdit: () => void
  cancelEdit: () => void
  /** Lưu xong: nhận giá trị mới (nếu có) rồi quay về chế độ xem. */
  finishEdit: (next?: T) => void
}

/** So sâu hai giá trị form, không phụ thuộc thứ tự khoá. */
export function isSameFormValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every((key) => isSameFormValue(left[key], right[key]))
}

/**
 * Chế độ xem / sửa của một màn Cài đặt dùng react-hook-form. `saved` là giá trị đang lưu và phải ổn định giữa các lần
 * render (useMemo hoặc hằng).
 */
export function useSettingsEdit<TInput extends FieldValues, TOutput = TInput>(
  form: UseFormReturn<TInput, unknown, TOutput>,
  saved: TInput
): SettingsEdit<TInput> {
  const [editing, setEditing] = useState(false)
  const editingRef = useRef(editing)
  // Khai báo trước effect của `saved` để effect đó đọc được chế độ mới nhất.
  useEffect(() => {
    editingRef.current = editing
  }, [editing])

  // Đăng ký theo dõi ô đã sửa, nếu không `keepDirtyValues` không biết ô nào cần giữ.
  void form.formState.dirtyFields
  const watched = useWatch({ control: form.control })

  const { reset } = form
  useEffect(() => {
    // Chỉ phụ thuộc `saved`: đang sửa thì dữ liệu tải lại không ghi đè ô người dùng đã gõ.
    reset(saved, editingRef.current ? { keepDirtyValues: true } : undefined)
  }, [reset, saved])

  return {
    editing,
    isDirty: editing && !isSameFormValue(watched, saved),
    startEdit: () => {
      reset(saved)
      setEditing(true)
    },
    cancelEdit: () => {
      reset(saved)
      setEditing(false)
    },
    finishEdit: (next) => {
      reset(next ?? saved)
      setEditing(false)
    },
  }
}
