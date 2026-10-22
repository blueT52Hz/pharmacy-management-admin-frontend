import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Check, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { InternalUseDetail } from '@/api/contract'
import { useCompleteInternalUse, useCreateInternalUse, useUpdateInternalUse } from '@/api/hooks/use-internal-uses'
import { isRealDomain } from '@/api/real-domains'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { canCancelInternalUse, useCancelInternalUseDialog } from '../components/use-cancel-internal-use'
import type { InternalUseEditor } from './use-internal-use-editor'

type Props = {
  doc: InternalUseDetail | undefined
  editor: InternalUseEditor
  branchId: string | null
  canCreate: boolean
  canComplete: boolean
  allowNextLeave: () => void
}

/** Lưu tạm · Hoàn thành · Hủy phiếu (đáy panel phải, như KiotViet). */
export function InternalUseEditorActions({ doc, editor, branchId, canCreate, canComplete, allowNextLeave }: Props) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const session = useSession()
  const create = useCreateInternalUse()
  const update = useUpdateInternalUse()
  const complete = useCompleteInternalUse()
  const [confirm, setConfirm] = useState(false)
  const { request: requestCancel, dialog: cancelDialog } = useCancelInternalUseDialog(() => {
    allowNextLeave()
    navigate({ to: '/internal-uses' })
  })
  const saving = create.isPending || update.isPending
  const busy = saving || complete.isPending
  const draft = !doc || doc.status === 'draft'
  const real = isRealDomain('internal-use')

  /** Người khác vừa hoàn thành / hủy → tải lại phiếu (trang tự chuyển chỉ xem). Thiếu tồn → tải lại tồn. */
  const onError = (error: unknown, fallback: string) => {
    const err = getApiError(error)
    // BE: toast nguyên câu (kể cả lỗi dựng payload ở FE); lỗi tồn/giữ lô/trạng thái → tải lại phiếu + tồn.
    toast.error(err?.message ?? (real && error instanceof Error ? error.message : fallback))
    if ((err?.code === 'INVALID_STATUS' || real) && doc) void qc.invalidateQueries({ queryKey: ['internal-uses', 'detail', doc.id] })
    if (err?.code === 'INSUFFICIENT_STOCK' || err?.code === 'LOT_EXPIRED' || real) void qc.invalidateQueries({ queryKey: ['stock'] })
  }

  const goDoc = (id: string) => {
    allowNextLeave()
    navigate({ to: '/internal-uses/$id', params: { id }, replace: true })
  }

  /** Lưu (tạo hoặc cập nhật); phiếu mới thì chuyển URL sang /$id. Trả phiếu đã lưu, null nếu lỗi. */
  const save = async (deferNav = false): Promise<InternalUseDetail | null> => {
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
  // BE: lý do bắt buộc (≤1000) thay cho loại xuất (BE không có).
  const block = empty
    ? 'Phiếu chưa có hàng nào'
    : editor.over
      ? 'Có lô vượt tồn — giảm SL ở ô tô đỏ'
      : editor.reasonInvalid
        ? 'Nhập lý do xuất (tối đa 1000 ký tự)'
        : undefined
  const completeBlock = block ?? (!real && !editor.header.typeId ? 'Chọn loại xuất trước khi hoàn thành' : undefined)

  if (!draft) {
    // Chỉ xem: còn mỗi nút Hủy (phiếu Hoàn thành, DQG chưa ghi nhận, có quyền).
    if (doc && canCancelInternalUse(session, doc)) {
      return (
        <>
          <Button variant='outline' className='text-destructive w-full' onClick={() => requestCancel(doc)}>
            Hủy phiếu
          </Button>
          {cancelDialog}
        </>
      )
    }
    // BE: phiếu đã xác nhận không huỷ được.
    return real && doc?.status === 'completed' ? (
      <p className='text-muted-foreground text-xs' title='Phiếu đã xác nhận không huỷ được — lập phiếu bù'>
        Phiếu đã xác nhận không huỷ được — lập phiếu bù.
      </p>
    ) : null
  }

  return (
    <div className='space-y-2'>
      <div className='grid grid-cols-2 gap-2'>
        {/* BE không có PUT: phiếu nháp đã lưu chỉ đọc nên không còn nút Lưu tạm (R6). */}
        {real && doc ? (
          <span />
        ) : (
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
      {real && !doc && (
        <p className='text-muted-foreground text-xs'>
          Phiếu lập xong không sửa được — sai thì hủy (có lý do) rồi lập lại.
        </p>
      )}
      {doc && canCancelInternalUse(session, doc) && (
        <Button variant='link' size='sm' className='text-destructive h-auto p-0' onClick={() => requestCancel(doc)}>
          Hủy phiếu
        </Button>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Hoàn thành phiếu xuất dùng nội bộ?'
        desc={
          real
            ? `Tồn kho sẽ bị trừ theo từng lô (giá trị tạm tính ${Math.round(editor.totalValue).toLocaleString('vi-VN')}). Phiếu đã xác nhận không hủy được.`
            : `Tồn kho sẽ bị trừ theo từng lô (tổng giá trị ${Math.round(editor.totalValue).toLocaleString('vi-VN')}) và phiếu được xếp vào hàng đợi liên thông CSDL Dược Quốc gia.`
        }
        confirmText='Hoàn thành'
        cancelBtnText='Xem lại'
        isLoading={busy}
        handleConfirm={() => void doComplete()}
      />
      {cancelDialog}
    </div>
  )
}
