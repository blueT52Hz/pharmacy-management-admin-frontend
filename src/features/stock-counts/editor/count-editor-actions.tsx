import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Check, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { isDqgLocked, type StockCountDetail } from '@/api/contract'
import {
  useCancelStockCount, useCompleteStockCount, useCreateStockCount, useUpdateStockCount,
} from '@/api/hooks/use-stock-counts'
import { isRealDomain } from '@/api/real-domains'
import { can } from '@/lib/authz'
import { getApiError } from '@/lib/get-api-error'
import { useSession } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'
import { CompleteCountDialog } from '../components/complete-count-dialog'
import type { StockCountEditor } from './use-stock-count-editor'

type Props = {
  count: StockCountDetail | undefined
  editor: StockCountEditor
  branchId: string | null
  canCount: boolean
  canComplete: boolean
  /** Còn lô chưa đếm / lô lệch thiếu lý do → khoá Hoàn thành. */
  blockers: { uncounted: number; missingReason: number }
  allowNextLeave: () => void
}

/** Lỗi BE/axios → message nguyên văn; lỗi FE ném (vd "BE chưa hỗ trợ…") → message của Error. */
const msgOf = (e: unknown, fallback: string) =>
  getApiError(e)?.message ?? (e instanceof Error && e.message ? e.message : fallback)

/** Lưu tạm · Hoàn thành · Huỷ phiếu (đáy panel phải, như KiotViet). Chế độ BE: Lập phiếu · Hoàn thành · Huỷ (lý do). */
export function CountEditorActions({ count, editor, branchId, canCount, canComplete, blockers, allowNextLeave }: Props) {
  const be = isRealDomain('stock-count')
  const session = useSession()
  // BE: huỷ là quyền riêng `stock-adjustment:cancel` (không dùng chung quyền tạo).
  const canCancel = !isDqgLocked(count) && canCount && (!be || (!!session && can(session, 'stock-adjustment:cancel')))
  const qc = useQueryClient()
  const navigate = useNavigate()
  const create = useCreateStockCount()
  const update = useUpdateStockCount()
  const complete = useCompleteStockCount()
  const cancel = useCancelStockCount()
  const [completeOpen, setCompleteOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  // F16: phiếu mới (BE) "Hoàn thành" = lập + cân bằng kho ngay → hỏi xác nhận như xuất huỷ / nhập hàng.
  const [confirmNewOpen, setConfirmNewOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const saving = create.isPending || update.isPending || finishing

  const reloadCount = () => count && qc.invalidateQueries({ queryKey: ['stock-counts', 'detail', count.id] })

  /** Trả phiếu đã lưu (hoặc phiếu hiện tại nếu không có gì để lưu); null nếu lỗi. */
  const save = async (): Promise<StockCountDetail | null> => {
    if (count && !editor.dirty) return count
    try {
      if (!count) {
        if (!branchId) return null
        const saved = await create.mutateAsync(editor.toCreateInput(branchId))
        toast.success(`Đã lưu phiếu ${saved.code}`)
        allowNextLeave()
        navigate({ to: '/stock-counts/$id', params: { id: saved.id }, replace: true })
        return saved
      }
      const saved = await update.mutateAsync({ id: count.id, input: editor.toUpdateInput() })
      editor.resetLocal()
      toast.success(`Đã lưu phiếu ${saved.code}`)
      return saved
    } catch (error) {
      const err = getApiError(error)
      toast.error(msgOf(error, 'Lưu phiếu thất bại'))
      if (err?.code === 'INVALID_STATUS' || err?.code === 'INVALID_DOCUMENT_STATE') reloadCount()
      return null
    }
  }

  /** BE phiếu mới: POST rồi confirm. Confirm lỗi → vẫn tới phiếu nháp + toast nguyên câu (R6). */
  const createAndComplete = async () => {
    if (!branchId) return
    setFinishing(true)
    let saved: StockCountDetail
    try {
      saved = await create.mutateAsync(editor.toCreateInput(branchId))
    } catch (error) {
      toast.error(msgOf(error, 'Lập phiếu thất bại'))
      setFinishing(false)
      return
    }
    try {
      await complete.mutateAsync(saved.id)
      toast.success(`Đã cân bằng kho phiếu ${saved.code}`)
    } catch (error) {
      toast.error(`Đã lập phiếu ${saved.code} nhưng chưa hoàn thành: ${msgOf(error, 'lỗi không rõ')}`)
    }
    allowNextLeave()
    navigate({ to: '/stock-counts/$id', params: { id: saved.id }, replace: true })
    setFinishing(false)
  }

  const handleComplete = async () => {
    if (be && !count) return setConfirmNewOpen(true)
    // Hoàn thành tính trên số ĐÃ LƯU → lưu trước. Phiếu mới: lưu xong trang chuyển sang /$id,
    // người dùng bấm Hoàn thành lần nữa ở đó (tránh mở dialog trên trang sắp bị thay).
    const saved = await save()
    if (saved && count) setCompleteOpen(true)
  }

  const reasonMissing = be && !count && !editor.reason.trim()
  const blocked = blockers.uncounted > 0 || blockers.missingReason > 0 || reasonMissing
  const blockReason = blockers.uncounted
    ? `Còn ${blockers.uncounted} lô chưa nhập số thực tế`
    : blockers.missingReason
      ? `Còn ${blockers.missingReason} lô lệch chưa có lý do`
      : reasonMissing
        ? 'Nhập lý do kiểm kho'
        : undefined
  // BE (vòng 2): nháp đã lưu sửa được qua PUT → luôn có nút lưu.
  const showSave = true

  const completeBtn = canComplete ? (
    <span title={blockReason} className='grid'>
      <Button
        className='h-14 flex-col gap-0.5 bg-emerald-600 text-white hover:bg-emerald-700'
        disabled={saving || blocked || editor.lines.length === 0}
        onClick={() => void handleComplete()}
      >
        <Check className='size-4' />
        Hoàn thành
      </Button>
    </span>
  ) : (
    <p className='text-muted-foreground flex items-center justify-center rounded-md border border-dashed p-2 text-center text-xs'>
      Quản lý sẽ hoàn thành phiếu
    </p>
  )

  return (
    <div data-tour='stock-count-editor-actions' className='space-y-2'>
      <div className={showSave ? 'grid grid-cols-2 gap-2' : 'grid gap-2'}>
        {showSave && (
          <Button
            className='h-14 flex-col gap-0.5'
            disabled={!canCount || saving || editor.lines.length === 0 || (!!count && !editor.dirty) || (be && blocked)}
            onClick={() => void save()}
          >
            {saving ? <Loader2 className='size-4 animate-spin' /> : <Save className='size-4' />}
            {be && !count ? 'Lập phiếu' : 'Lưu tạm'}
          </Button>
        )}
        {completeBtn}
      </div>
      {blocked && (canComplete || be) && (
        // Lý do Hoàn thành bị khoá: hộp vàng có biểu tượng, không để chữ xám dễ bị bỏ qua.
        <p className='flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400'>
          <AlertCircle className='size-3.5 shrink-0' />
          {blockReason}
        </p>
      )}
      {count && canCancel && (
        <Button variant='link' size='sm' className='text-destructive h-auto p-0' onClick={() => setCancelOpen(true)}>
          Huỷ phiếu
        </Button>
      )}

      <ConfirmDialog
        open={confirmNewOpen}
        onOpenChange={setConfirmNewOpen}
        title='Lập phiếu và cân bằng kho?'
        desc={`Tồn kho của ${editor.lines.length} lô sẽ được điều chỉnh theo số thực tế đã đếm và KHÔNG sửa lại được. Kiểm tra lại số đếm trước khi xác nhận.`}
        confirmText='Cân bằng kho'
        cancelBtnText='Xem lại'
        isLoading={finishing}
        handleConfirm={() => {
          setConfirmNewOpen(false)
          void createAndComplete()
        }}
      />
      {count && (
        <CompleteCountDialog open={completeOpen} onOpenChange={setCompleteOpen} count={count} onStale={() => void reloadCount()} />
      )}
      {count && be && (
        <DocCancelReasonDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          title={`Huỷ phiếu ${count.code}?`}
          description='Phiếu đã huỷ không hoàn thành được nữa. Nhập lý do huỷ.'
          isLoading={cancel.isPending}
          onConfirm={async (reason) => {
            try {
              await cancel.mutateAsync({ id: count.id, reason })
              toast.success(`Đã huỷ phiếu ${count.code}`)
              allowNextLeave()
              navigate({ to: '/stock-counts' })
            } catch (error) {
              toast.error(msgOf(error, 'Huỷ phiếu thất bại'))
              throw error
            }
          }}
        />
      )}
      {count && !be && (
        <ConfirmDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          destructive
          title={`Huỷ phiếu ${count.code}?`}
          desc='Phiếu đã huỷ không sửa và không cân bằng kho được nữa.'
          confirmText='Huỷ phiếu'
          cancelBtnText='Không'
          isLoading={cancel.isPending}
          handleConfirm={async () => {
            try {
              await cancel.mutateAsync(count.id)
              toast.success(`Đã huỷ phiếu ${count.code}`)
              allowNextLeave()
              navigate({ to: '/stock-counts' })
            } catch (error) {
              toast.error(getApiError(error)?.message ?? 'Huỷ phiếu thất bại')
            }
          }}
        />
      )}
    </div>
  )
}
