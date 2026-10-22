import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Check, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { DisposalDetail } from '@/api/contract'
import { useCompleteDisposal, useCreateDisposal, useUpdateDisposal } from '@/api/hooks/use-disposals'
import { isRealDomain } from '@/api/real-domains'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  CONFIRMED_NO_CANCEL_HINT, canCancelDisposal, disposalErrorMessage, useCancelDisposalDialog,
} from '../components/use-cancel-disposal'
import type { DisposalEditor } from './use-disposal-editor'

type Props = {
  doc: DisposalDetail | undefined
  editor: DisposalEditor
  branchId: string | null
  canCreate: boolean
  canComplete: boolean
  allowNextLeave: () => void
}

/** Lưu tạm · Hoàn thành · Hủy phiếu (đáy panel phải, như KiotViet). */
export function DisposalEditorActions({ doc, editor, branchId, canCreate, canComplete, allowNextLeave }: Props) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const session = useSession()
  const create = useCreateDisposal()
  const update = useUpdateDisposal()
  const complete = useCompleteDisposal()
  const [confirm, setConfirm] = useState(false)
  const { request: requestCancel, dialog: cancelDialog } = useCancelDisposalDialog(() => {
    allowNextLeave()
    navigate({ to: '/disposals' })
  })
  const saving = create.isPending || update.isPending
  const busy = saving || complete.isPending
  const draft = !doc || doc.status === 'draft'
  // Chế độ BE: phiếu mới Lưu tạm = POST; phiếu đã lưu chỉ còn Hoàn thành (confirm) / Hủy (R6).
  const real = isRealDomain('disposal')

  /** Người khác vừa hoàn thành / hủy → tải lại phiếu. Thiếu tồn → tải lại tồn. Người xuất hủy bị khoá → chọn lại. */
  const onError = (error: unknown, fallback: string) => {
    const err = getApiError(error)
    // Lỗi BE (1700/1701/1704/1711…) + Error payload: toast nguyên câu (R17).
    toast.error(disposalErrorMessage(error, fallback))
    if (real) {
      // BE: tồn/phiếu có thể đã đổi (người khác xác nhận, hết tồn) → tải lại để số trên màn đúng.
      if (doc) void qc.invalidateQueries({ queryKey: ['disposals', 'detail', doc.id] })
      void qc.invalidateQueries({ queryKey: ['stock'] })
      return
    }
    if (err?.code === 'INVALID_STATUS' && doc) void qc.invalidateQueries({ queryKey: ['disposals', 'detail', doc.id] })
    if (err?.code === 'INSUFFICIENT_STOCK' || err?.code === 'LOT_NOT_IN_BRANCH') void qc.invalidateQueries({ queryKey: ['stock'] })
    if (err?.code === 'ISSUER_NOT_FOUND') editor.setHeader({ issuerId: '' })
  }

  const goDoc = (id: string) => {
    allowNextLeave()
    navigate({ to: '/disposals/$id', params: { id }, replace: true })
  }

  /** Lưu (tạo hoặc cập nhật); phiếu mới thì chuyển URL sang /$id. Trả phiếu đã lưu, null nếu lỗi. */
  const save = async (deferNav = false): Promise<DisposalDetail | null> => {
    if (doc && !editor.dirty) return doc
    try {
      if (!doc) {
        if (!branchId) return null
        const saved = await create.mutateAsync(editor.toCreateInput(branchId))
        // deferNav (Hoàn thành từ phiếu mới): chỉ chuyển trang SAU khi confirm xong, tránh nút bấm lại ở trang mới.
        if (!deferNav) goDoc(saved.id)
        return saved
      }
      const saved = await update.mutateAsync({ id: doc.id, input: editor.toUpdateInput() })
      editor.resetLocal()
      return saved
    } catch (error) {
      onError(error, 'Lưu phiếu thất bại')
      return null
    }
  }

  /** Hoàn thành tính trên số ĐÃ LƯU → lưu trước rồi mới hoàn thành (một lần bấm). */
  const doComplete = async () => {
    const wasNew = !doc
    const saved = await save(true)
    if (!saved) {
      setConfirm(false)
      return
    }
    try {
      await complete.mutateAsync(saved.id)
      toast.success(`Đã hoàn thành phiếu ${saved.code} — tồn kho đã được trừ`)
    } catch (error) {
      onError(error, 'Hoàn thành phiếu thất bại')
    } finally {
      if (wasNew) goDoc(saved.id)
      setConfirm(false)
    }
  }

  const empty = editor.lines.length === 0
  const block = empty
    ? 'Phiếu chưa có hàng nào'
    : editor.over
      ? 'Có lô vượt tồn — giảm SL ở ô tô đỏ'
      : real && !editor.header.reason.trim()
        ? 'Nhập lý do xuất huỷ'
        : !real && !editor.header.issuerId
          ? 'Chọn người xuất hủy'
          : undefined
  const completeBlock = block

  if (!draft) {
    // BE: phiếu đã xác nhận không huỷ được (1701) — nút khoá kèm lý do.
    if (real && doc?.status === 'completed') {
      return <Button variant='outline' className='w-full' disabled title={CONFIRMED_NO_CANCEL_HINT}>Hủy phiếu</Button>
    }
    // Chỉ xem: còn mỗi nút Hủy (phiếu Hoàn thành, DQG chưa ghi nhận, có quyền).
    return doc && canCancelDisposal(session, doc) ? (
      <>
        <Button variant='outline' className='text-destructive w-full' onClick={() => requestCancel(doc)}>
          Hủy phiếu
        </Button>
        {cancelDialog}
      </>
    ) : null
  }

  return (
    <div className='space-y-2'>
      <div className={real && doc ? 'grid gap-2' : 'grid grid-cols-2 gap-2'}>
        {/* BE + phiếu đã lưu: không còn "Lưu tạm" (không sửa được nháp). */}
        {!(real && doc) && (
          <Button
            variant='outline'
            className='h-12'
            disabled={!canCreate || busy || !!block || (!!doc && !editor.dirty)}
            onClick={() => void save().then((s) => s && toast.success(`Đã lưu phiếu ${s.code}`))}
          >
            {saving ? <Loader2 className='size-4 animate-spin' /> : <Save className='size-4' />} Lưu tạm
          </Button>
        )}
        {canComplete ? (
          <span title={completeBlock} className='grid'>
            <Button className='h-12' disabled={busy || !!completeBlock} onClick={() => setConfirm(true)}>
              <Check className='size-4' /> Hoàn thành
            </Button>
          </span>
        ) : (
          <p className='text-muted-foreground flex items-center justify-center rounded-md border border-dashed p-2 text-center text-xs'>
            Quản lý sẽ hoàn thành phiếu
          </p>
        )}
      </div>
      {completeBlock && !empty && (
        // Lý do bị khoá: hộp vàng có biểu tượng, không để chữ xám dễ bị bỏ qua.
        <p className='flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400'>
          <AlertCircle className='size-3.5 shrink-0' /> {completeBlock}
        </p>
      )}
      {real && doc && (
        <p className='text-muted-foreground text-xs'>Phiếu nháp đã lưu không sửa được — sai thì hủy (có lý do) rồi lập lại.</p>
      )}
      {doc && canCancelDisposal(session, doc) && (
        <Button variant='link' size='sm' className='text-destructive h-auto p-0' onClick={() => requestCancel(doc)}>
          Hủy phiếu
        </Button>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Hoàn thành phiếu xuất hủy?'
        desc={real
          ? `Tồn kho sẽ bị trừ theo từng lô (giá trị tạm tính ${Math.round(editor.totalValue).toLocaleString('vi-VN')}; BE chốt theo giá lô khi xác nhận). Phiếu đã xác nhận không hủy được.`
          : `Tồn kho sẽ bị trừ theo từng lô (tổng giá trị hủy ${Math.round(editor.totalValue).toLocaleString('vi-VN')}) và phiếu được xếp vào hàng đợi liên thông CSDL Dược Quốc gia.`}
        confirmText='Hoàn thành'
        cancelBtnText='Xem lại'
        isLoading={busy}
        handleConfirm={() => void doComplete()}
      />
      {cancelDialog}
    </div>
  )
}
