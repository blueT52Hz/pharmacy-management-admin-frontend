import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Check, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import { useCancelStockCount, useCreateStockCount, useUpdateStockCount } from '@/api/hooks/use-stock-counts'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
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

/** Lưu tạm · Hoàn thành · Hủy phiếu (đáy panel phải, như KiotViet). */
export function CountEditorActions({ count, editor, branchId, canCount, canComplete, blockers, allowNextLeave }: Props) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const create = useCreateStockCount()
  const update = useUpdateStockCount()
  const cancel = useCancelStockCount()
  const [completeOpen, setCompleteOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const saving = create.isPending || update.isPending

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
      toast.error(err?.message ?? 'Lưu phiếu thất bại')
      if (err?.code === 'INVALID_STATUS') reloadCount()
      return null
    }
  }

  const handleComplete = async () => {
    // Hoàn thành tính trên số ĐÃ LƯU → lưu trước. Phiếu mới: lưu xong trang chuyển sang /$id,
    // người dùng bấm Hoàn thành lần nữa ở đó (tránh mở dialog trên trang sắp bị thay).
    const saved = await save()
    if (saved && count) setCompleteOpen(true)
  }

  const blocked = blockers.uncounted > 0 || blockers.missingReason > 0
  const blockReason = blockers.uncounted
    ? `Còn ${blockers.uncounted} lô chưa nhập số thực tế`
    : blockers.missingReason
      ? `Còn ${blockers.missingReason} lô lệch chưa có lý do`
      : undefined

  return (
    <div className='space-y-2'>
      <div className='grid grid-cols-2 gap-2'>
        <Button
          className='h-14 flex-col gap-0.5'
          disabled={!canCount || saving || editor.lines.length === 0 || (!!count && !editor.dirty)}
          onClick={() => void save()}
        >
          {saving ? <Loader2 className='size-4 animate-spin' /> : <Save className='size-4' />}
          Lưu tạm
        </Button>
        {canComplete ? (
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
        )}
      </div>
      {blocked && canComplete && (
        // Lý do Hoàn thành bị khoá: hộp vàng có biểu tượng, không để chữ xám dễ bị bỏ qua.
        <p className='flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400'>
          <AlertCircle className='size-3.5 shrink-0' />
          {blockReason}
        </p>
      )}
      {count && canCount && (
        <Button variant='link' size='sm' className='text-destructive h-auto p-0' onClick={() => setCancelOpen(true)}>
          Hủy phiếu
        </Button>
      )}

      {count && (
        <CompleteCountDialog open={completeOpen} onOpenChange={setCompleteOpen} count={count} onStale={() => void reloadCount()} />
      )}
      {count && (
        <ConfirmDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          destructive
          title={`Hủy phiếu ${count.code}?`}
          desc='Phiếu đã hủy không sửa và không cân bằng kho được nữa.'
          confirmText='Hủy phiếu'
          cancelBtnText='Không'
          isLoading={cancel.isPending}
          handleConfirm={async () => {
            try {
              await cancel.mutateAsync(count.id)
              toast.success(`Đã hủy phiếu ${count.code}`)
              allowNextLeave()
              navigate({ to: '/stock-counts' })
            } catch (error) {
              toast.error(getApiError(error)?.message ?? 'Hủy phiếu thất bại')
            }
          }}
        />
      )}
    </div>
  )
}
