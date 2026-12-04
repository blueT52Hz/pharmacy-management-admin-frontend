import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import type { DrugLeafletDraftSummary, DrugLeafletStatus } from '@/api/contract'

/** Bản nháp đang được dialog tải ảnh theo dõi: dialog tự mở drawer nên không báo toast. */
const watchedByDialog = new Set<string>()
export const watchLeafletDraft = (id: string) => void watchedByDialog.add(id)
export const unwatchLeafletDraft = (id: string) => void watchedByDialog.delete(id)

/**
 * So trạng thái lần trước với lần này của danh sách bản nháp: bản nào PROCESSING -> READY thì báo một lần,
 * kèm nút "Mở". Lần tải đầu (chưa có trạng thái trước) không báo.
 */
export function useLeafletReadyToast(
  drafts: DrugLeafletDraftSummary[] | undefined,
  onOpen: (id: string) => void,
) {
  const prev = useRef<Map<string, DrugLeafletStatus> | null>(null)
  const openRef = useRef(onOpen)
  useEffect(() => {
    openRef.current = onOpen
  })

  useEffect(() => {
    if (!drafts) return
    const before = prev.current
    if (before) {
      for (const d of drafts) {
        if (before.get(d.id) === 'PROCESSING' && d.status === 'READY' && !watchedByDialog.has(d.id)) {
          toast.success('Tờ HDSD đã đọc xong, chờ đối chiếu', {
            action: { label: 'Mở', onClick: () => openRef.current(d.id) },
          })
        }
      }
    }
    prev.current = new Map(drafts.map((d) => [d.id, d.status]))
  }, [drafts])
}
