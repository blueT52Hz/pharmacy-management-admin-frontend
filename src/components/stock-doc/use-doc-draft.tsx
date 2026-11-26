import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { shouldPreserveDrafts } from '@/components/chain-view/unsaved-changes'
import { formatDocDateTime } from './format-doc-date-time'

const PREFIX = 'doc-draft:'
const SAVE_DELAY = 500

type Stored<T> = { v: 1; savedAt: string; data: T }

/** localStorage có thể bị chặn / đầy — mọi lỗi đều nuốt, không được làm hỏng trang sửa phiếu. */
function readDraft<T>(key: string): Stored<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (!raw) return null
    const s = JSON.parse(raw) as Stored<T>
    return s && s.v === 1 && typeof s.savedAt === 'string' ? s : null
  } catch {
    return null
  }
}
function writeDraft(key: string, data: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ v: 1, savedAt: new Date().toISOString(), data }))
  } catch {
    // Bỏ qua: hết quota / không có storage.
  }
}
function removeDraft(key: string) {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    // Bỏ qua.
  }
}

type Options<T> = {
  /** `${userId}:${docType}:${docId ?? 'new'}:${branchId}`; null = chưa sẵn sàng / không dùng nháp. */
  key: string | null
  /** Phiếu không còn sửa được (đã hoàn thành / huỷ) → xoá nháp im lặng, không hỏi. */
  disabled?: boolean
  dirty: boolean
  /** JSON thuần của state cục bộ (bản vá trên dữ liệu server). */
  snapshot: T
  restore: (s: T) => void
  /** Nháp cũ hơn bản server (người khác đã sửa) → bỏ im lặng. */
  isStale?: (savedAt: string) => boolean
}

/**
 * Tự lưu bản nháp phiếu vào localStorage khi còn thay đổi chưa lưu (thay cho hộp beforeunload
 * của trình duyệt): tải lại / đóng tab / sập trình duyệt mở lại sẽ hỏi "Mở bản nháp chưa lưu?" (như KiotViet).
 * - Lưu trễ ~500ms + ghi ngay khi pagehide / tab ẩn. dirty=false (đã lưu / bỏ) → xoá nháp.
 * - Chưa trả lời hộp hỏi thì không ghi nháp mới (tránh đè bản cũ). `pending` = đang chờ quyết định —
 *   trang dùng để hoãn điền sẵn (?copyFrom / ?drugIds).
 * - Rời trang trong app (đã xác nhận ở useLeaveGuard) → unmount → xoá nháp.
 * - Đóng hộp hỏi bằng Esc (không trả lời) → GIỮ nháp, lần mở sau hỏi lại; trong lúc đó không tự lưu đè.
 *   Sửa rồi lưu được (dirty true → false) hoặc clear() → coi như Bỏ qua, xoá nháp.
 */
export function useDocDraft<T>({ key, disabled = false, dirty, snapshot, restore, isStale }: Options<T>) {
  const [asking, setAsking] = useState<Stored<T> | null>(null)
  /** Key đã kiểm xong nháp (không có / đã trả lời) — chỉ khi đó mới được ghi. */
  const [settledKey, setSettledKey] = useState<string | null>(null)
  /** Đã đóng hộp hỏi mà không trả lời: không hỏi nữa (tới lần mở sau), nhưng cũng không ghi đè nháp. */
  const [dismissed, setDismissed] = useState(false)
  const dirtyWhileDismissed = useRef(false)
  const json = JSON.stringify(snapshot)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** clear() đã gọi (lưu/huỷ xong, sắp rời trang) → ngừng ghi tới khi dirty về false. */
  const suppressed = useRef(false)
  const live = useRef({ key, json, dirty, active: false })
  const active = !!key && !disabled && settledKey === key && !suppressed.current
  live.current = { key, json, dirty, active }
  const staleRef = useRef(isStale)
  staleRef.current = isStale

  const cancelTimer = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  // Mở trang / đổi key: có nháp → hỏi; phiếu không còn sửa được / nháp cũ → xoá im lặng.
  useEffect(() => {
    if (!key) return
    setDismissed(false)
    dirtyWhileDismissed.current = false
    const s = readDraft<T>(key)
    if (s && !disabled && !staleRef.current?.(s.savedAt)) {
      setAsking(s)
      return
    }
    if (s) removeDraft(key)
    setAsking(null)
    setSettledKey(key)
  }, [key, disabled])

  // Ghi trễ khi dirty; hết dirty → xoá.
  useEffect(() => {
    if (!dirty) suppressed.current = false
    if (!active || !key) return
    if (!dirty) {
      cancelTimer()
      removeDraft(key)
      return
    }
    cancelTimer()
    timer.current = setTimeout(() => writeDraft(key, JSON.parse(json)), SAVE_DELAY)
    return cancelTimer
  }, [active, key, dirty, json])

  // Đã đóng hộp hỏi: sửa rồi lưu được (dirty true → false) = Bỏ qua nháp cũ, bắt đầu tự lưu lại.
  useEffect(() => {
    if (!dismissed || !key) return
    if (dirty) {
      dirtyWhileDismissed.current = true
      return
    }
    if (!dirtyWhileDismissed.current) return
    dirtyWhileDismissed.current = false
    removeDraft(key)
    setDismissed(false)
    setSettledKey(key)
  }, [dismissed, dirty, key])

  // Rời trang thật (reload / đóng tab): ghi ngay, không chờ debounce.
  useEffect(() => {
    const flush = () => {
      const c = live.current
      if (c.active && c.key && c.dirty && !suppressed.current) writeDraft(c.key, JSON.parse(c.json))
    }
    const onVis = () => document.visibilityState === 'hidden' && flush()
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // Unmount do điều hướng trong app (đã xác nhận bỏ / đã lưu) → bỏ nháp.
  // StrictMode unmount giả lúc mount: chưa settled nên không xoá nhầm.
  // Riêng unmount do chuyển sang Toàn chuỗi (người dùng đã xác nhận ở bộ chọn chi nhánh) → GIỮ nháp, ghi ngay.
  useEffect(() => () => {
    cancelTimer()
    const c = live.current
    if (!c.active || !c.key) return
    if (shouldPreserveDrafts()) {
      if (c.dirty && !suppressed.current) writeDraft(c.key, JSON.parse(c.json))
      return
    }
    removeDraft(c.key)
  }, [])

  const clear = () => {
    cancelTimer()
    suppressed.current = true
    if (key) removeDraft(key)
  }

  const answer = (accept: boolean) => {
    if (!asking || !key) return
    if (accept) restore(asking.data)
    else removeDraft(key)
    setAsking(null)
    setSettledKey(key)
  }

  // "Bỏ qua" là Button thường (không phải AlertDialogCancel) để tách khỏi Esc = chỉ đóng, giữ nháp.
  const dialog: ReactNode = (
    <AlertDialog
      open={!!asking && !!key && !disabled}
      onOpenChange={(open) => {
        if (open) return
        setAsking(null)
        setDismissed(true)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader className='text-start'>
          <AlertDialogTitle>Mở bản nháp chưa lưu?</AlertDialogTitle>
          <AlertDialogDescription>
            Phiếu có thay đổi chưa được lưu lên máy chủ lúc {formatDocDateTime(asking?.savedAt)}. Mở lại bản nháp?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant='outline' onClick={() => answer(false)}>Bỏ qua</Button>
          <Button onClick={() => answer(true)}>Đồng ý</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  return { dialog, clear, pending: !!key && settledKey !== key && !dismissed }
}
