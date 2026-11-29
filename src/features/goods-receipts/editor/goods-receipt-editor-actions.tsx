import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Check, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { isDqgLocked, type GoodsReceiptWithLines } from '@/api/contract'
import { useCancelGoodsReceipt, useConfirmGoodsReceipt, useCreateGoodsReceipt, useUpdateGoodsReceipt } from '@/api/hooks/use-goods-receipts'
import { getApiError } from '@/lib/get-api-error'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { GoodsReceiptCancelDialog } from '../components/goods-receipt-cancel-dialog'
import { toastReceiptWarnings } from '../lib/toast-receipt-warnings'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

type Props = {
  doc: GoodsReceiptWithLines | undefined
  editor: GoodsReceiptEditor
  branchId: string | null
  canWrite: boolean
  allowNextLeave: () => void
  /** Cuộn tới + nháy dòng hàng lỗi. */
  onHighlight: (drugId: string) => void
}

/** Lưu tạm · Hoàn thành · Huỷ phiếu (đáy panel phải, như KiotViet). */
export function GoodsReceiptEditorActions({ doc, editor, branchId, canWrite, allowNextLeave, onHighlight }: Props) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const create = useCreateGoodsReceipt()
  const update = useUpdateGoodsReceipt()
  const confirm = useConfirmGoodsReceipt()
  const cancel = useCancelGoodsReceipt()
  // BE tách quyền: lập/sửa nháp (canWrite = goods-receipt:create), xác nhận và huỷ là hai quyền riêng.
  const canConfirm = useCan('goods-receipt:confirm')
  const canCancel = useCan('goods-receipt:cancel')
  const [ask, setAsk] = useState<'complete' | 'cancel' | null>(null)
  const saving = create.isPending || update.isPending
  const busy = saving || confirm.isPending || cancel.isPending

  const onError = (error: unknown, fallback: string) => {
    const err = getApiError(error)
    // Lỗi payload BE (thiếu ĐVT, SL/giá không nguyên…) là Error tiếng Việt thường, không phải lỗi API.
    toast.error(err?.message ?? (error instanceof Error && error.message ? error.message : fallback))
    const drugId = (err?.details as { drugId?: string } | undefined)?.drugId
    if (drugId) onHighlight(drugId)
    if ((err?.code === 'INVALID_STATUS' || err?.code === 'INVALID_DOCUMENT_STATE') && doc) void qc.invalidateQueries({ queryKey: ['goods-receipts', 'detail', doc.id] })
  }

  /** Lưu (tạo/cập nhật); phiếu mới chuyển URL sang /$id. Trả phiếu đã lưu, null nếu lỗi. */
  const save = async (quiet = false): Promise<GoodsReceiptWithLines | null> => {
    if (doc && !editor.dirty) return doc
    if (!branchId) {
      // ADMIN BE phải có chi nhánh đang chọn mới tạo được phiếu.
      if (editor.beMode) toast.error('Chọn chi nhánh trước khi lưu phiếu nhập')
      return null
    }
    try {
      if (!doc) {
        const saved = await create.mutateAsync(editor.toInput(branchId))
        if (!quiet) toastReceiptWarnings(saved.warnings)
        allowNextLeave()
        navigate({ to: '/goods-receipts/$id', params: { id: saved.id }, replace: true })
        return saved
      }
      const saved = await update.mutateAsync({ id: doc.id, input: editor.toInput(doc.branchId) })
      editor.resetLocal()
      if (!quiet) toastReceiptWarnings(saved.warnings)
      return saved
    } catch (error) {
      onError(error, 'Lưu phiếu thất bại')
      return null
    }
  }

  /** Hoàn thành tính trên số ĐÃ LƯU → lưu trước rồi xác nhận (một lần bấm). */
  const doComplete = async () => {
    const saved = await save(true) // cảnh báo hạn dùng chỉ toast ở bước xác nhận (BE kiểm cả hai bước)
    if (!saved) return setAsk(null)
    try {
      const confirmed = await confirm.mutateAsync(saved.id)
      toast.success(`Đã nhập hàng phiếu ${saved.code}`)
      toastReceiptWarnings(confirmed.warnings)
      allowNextLeave()
      navigate({ to: '/goods-receipts', search: { expand: saved.id } })
    } catch (error) {
      onError(error, 'Hoàn thành phiếu thất bại')
    } finally {
      setAsk(null)
    }
  }

  const doCancel = async () => {
    if (!doc) return
    try {
      await cancel.mutateAsync(doc.id)
      toast.success(`Đã huỷ phiếu ${doc.code}`)
      allowNextLeave()
      navigate({ to: '/goods-receipts' })
    } catch (error) {
      onError(error, 'Huỷ phiếu thất bại')
    } finally {
      setAsk(null)
    }
  }

  if (!canWrite || (doc && doc.status !== 'draft')) return null
  const block = editor.completeIssue?.message
  const a = editor.amounts

  return (
    <div data-tour='goods-receipt-editor-actions' className='space-y-2'>
      <div className='grid grid-cols-2 gap-2'>
        <Button variant='outline' className='h-12 rounded-xl border-[#0070f4] text-base font-semibold text-[#0070f4] hover:bg-[#0070f4]/10 hover:text-[#0070f4]' disabled={busy || !!editor.saveIssue || (!!doc && !editor.dirty)}
          onClick={() => void save().then((s) => s && toast.success(`Đã lưu phiếu tạm ${s.code}`))}>
          {saving ? <Loader2 className='size-5 animate-spin' /> : <Save className='size-5' />} Lưu tạm
        </Button>
        <span title={block} className='grid'>
          <Button className='h-12 rounded-xl bg-[#0070f4] text-base font-semibold text-white hover:bg-[#005fd0]' disabled={busy || !!block || !canConfirm} onClick={() => setAsk('complete')}>
            <Check className='size-5' /> Hoàn thành
          </Button>
        </span>
      </div>
      {block && editor.items.length > 0 && (
        <button type='button' onClick={() => editor.completeIssue?.drugId && onHighlight(editor.completeIssue.drugId)}
          className='flex w-full items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-start text-xs font-medium text-amber-700 dark:text-amber-400'>
          <AlertCircle className='size-3.5 shrink-0' /> {block}
        </button>
      )}
      {doc && canCancel && !isDqgLocked(doc) && (
        <Button variant='link' size='sm' className='text-destructive h-auto p-0' onClick={() => setAsk('cancel')}>Huỷ phiếu</Button>
      )}
      <ConfirmDialog
        open={ask === 'complete'}
        onOpenChange={(v) => !v && setAsk(null)}
        title='Hoàn thành phiếu nhập hàng?'
        desc={`Hàng sẽ được cộng vào tồn kho theo lô và không sửa được dòng hàng nữa. Cần trả NCC ${a.payable.toLocaleString('vi-VN')}, trả ngay ${Math.min(editor.payNow, a.payable).toLocaleString('vi-VN')}.`}
        confirmText='Hoàn thành'
        cancelBtnText='Xem lại'
        isLoading={busy}
        handleConfirm={() => void doComplete()}
      />
      {/* Chế độ BE: hỏi lý do (bắt buộc) qua dialog của danh sách phiếu; mock giữ hộp xác nhận cũ. */}
      {editor.beMode && doc && (
        <GoodsReceiptCancelDialog open={ask === 'cancel'} onOpenChange={(v) => !v && setAsk(null)}
          receipt={{ id: doc.id, code: doc.code, status: doc.status }}
          onCancelled={() => { allowNextLeave(); navigate({ to: '/goods-receipts' }) }} />
      )}
      <ConfirmDialog
        destructive
        open={!editor.beMode && ask === 'cancel'}
        onOpenChange={(v) => !v && setAsk(null)}
        title={`Huỷ phiếu ${doc?.code ?? ''}?`}
        desc='Phiếu tạm sẽ chuyển sang Đã huỷ. Tồn kho không bị ảnh hưởng.'        confirmText='Huỷ phiếu'
        isLoading={busy}
        handleConfirm={() => void doCancel()}
      />
    </div>
  )
}
