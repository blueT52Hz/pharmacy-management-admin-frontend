import { useEffect } from 'react'
import { create } from 'zustand'
import { useAuthStore } from '@/stores/auth-store'
import { isChainViewActive, useBranchStore } from '@/stores/branch-store'

/**
 * Sổ đăng ký "màn đang có thay đổi chưa lưu" toàn app — để bộ chọn chi nhánh hỏi xác nhận trước khi đổi chế độ
 * (Toàn chuỗi / chi nhánh khác). Editor phiếu đăng ký qua `useLeaveGuard` (cơ chế chặn rời trang sẵn có).
 */
const useUnsavedStore = create<{ count: number; add: (d: number) => void }>()((set) => ({
  count: 0,
  add: (d) => set((s) => ({ count: Math.max(0, s.count + d) })),
}))

/** Đăng ký `dirty` của một màn; tự gỡ khi hết dirty / unmount. */
export function useRegisterUnsaved(dirty: boolean) {
  const add = useUnsavedStore((s) => s.add)
  useEffect(() => {
    if (!dirty) return
    add(1)
    return () => add(-1)
  }, [dirty, add])
}

/** Có màn nào đang giữ thay đổi chưa lưu không. */
export const useHasUnsavedChanges = () => useUnsavedStore((s) => s.count > 0)

/**
 * Chuyển sang Toàn chuỗi sẽ thay editor bằng cổng chặn (unmount). Bình thường unmount = rời trang đã xác nhận →
 * `useDocDraft` xoá nháp; riêng lần unmount do đổi chế độ thì GIỮ nháp (ghi ngay) để chọn lại chi nhánh là mở tiếp.
 * Cờ chỉ sống ~1 giây quanh lần đổi chế độ, không ảnh hưởng lần rời trang sau. Ngoài cờ, unmount lúc Toàn chuỗi
 * ĐANG có hiệu lực cũng giữ nháp: editor không thể mount khi Toàn chuỗi (cổng chặn) nên unmount lúc đó chỉ có thể do
 * đổi chế độ — không phụ thuộc thời gian (máy chậm, render > 1 giây vẫn không mất nháp).
 */
let preserveUntil = 0
export function preserveDraftsOnModeSwitch(now = Date.now()) {
  preserveUntil = now + 1000
}
export function shouldPreserveDrafts(now = Date.now()) {
  return now <= preserveUntil || isChainViewActive(useBranchStore.getState(), useAuthStore.getState().auth.session)
}
