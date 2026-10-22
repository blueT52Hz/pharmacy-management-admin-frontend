import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Check, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { PurchaseReturnDetail } from '@/api/contract'
import { useCompletePurchaseReturn, useCreatePurchaseReturn, useUpdatePurchaseReturn } from '@/api/hooks/use-purchase-returns'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { canCancelPurchaseReturn, useCancelPurchaseReturnDialog } from '../components/use-cancel-purchase-return'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'

type Props = {
  doc: PurchaseReturnDetail | undefined
  editor: PurchaseReturnEditor
  branchId: string | null
  canWrite: boolean
  allowNextLeave: () => void
}

/** Mã lỗi làm số "còn trả được" / tồn trên màn hình cũ đi → tải lại. */
const STALE_CODES = ['INSUFFICIENT_STOCK', 'RETURN_EXCEEDS_RECEIVED', 'REFUND_EXPENSE_INVALID', 'LOT_NOT_IN_BRANCH']

/** Lưu tạm · Hoàn thành · Hủy phiếu (đáy panel phải). Hoàn thành = lưu rồi hoàn thành trong một lần bấm. */
export function PurchaseReturnEditorActions({ doc, editor, branchId, canWrite, allowNextLeave }: Props) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const session = useSession()
  const create = useCreatePurchaseReturn()
  const update = useUpdatePurchaseReturn()
  const complete = useCompletePurchaseReturn()
  const [confirm, setConfirm] = useState(false)
  const { request: requestCancel, dialog: cancelDialog } = useCancelPurchaseReturnDialog(() => {
    allowNextLeave()
    navigate({ to: '/purchase-returns' })
  })
  const saving = create.isPending || update.isPending
  const busy = saving || complete.isPending

  const onError = (error: unknown, fallback: string) => {
    const err = getApiError(error)
    // Lỗi BE (ErrorException) → toast nguyên câu; lỗi thường (vd. "BE chưa hỗ trợ") → message của Error.
    toast.error(err?.message ?? (error instanceof Error && error.message ? error.message : fallback))
    if ((err?.code === 'INVALID_STATUS' || err?.code === 'INVALID_DOCUMENT_STATE') && doc) void qc.invalidateQueries({ queryKey: ['purchase-returns', 'detail', doc.id] })
    if (STALE_CODES.includes(err?.code ?? '')) {
      void qc.invalidateQueries({ queryKey: ['stock'] })
      void qc.invalidateQueries({ queryKey: ['purchase-returns', 'returnable'] })
    }
    if (err?.code === 'RETURNER_INVALID') editor.setHeader({ returnerId: '' })
  }

  const goDoc = (id: string) => {
    allowNextLeave()
    navigate({ to: '/purchase-returns/$id', params: { id }, replace: true })
  }

  /** Lưu (tạo hoặc cập nhật); phiếu mới thì chuyển URL sang /$id. Trả phiếu đã lưu, null nếu lỗi. */
  const save = async (deferNav = false): Promise<PurchaseReturnDetail | null> => {
    // BE: phiếu nháp đã lưu chỉ đọc (không có PUT) → dùng nguyên bản đã lưu.
    if (doc && (!editor.dirty || editor.beMode)) return doc
    try {
      if (!doc) {
        if (!branchId) return null
        const saved = await create.mutateAsync(editor.toCreateInput(branchId))
        if (editor.beMode) editor.resetLocal() // phiếu BE mở lại chỉ đọc, bỏ bản vá cục bộ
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

  const doComplete = async () => {
    const wasNew = !doc
    const saved = await save(true)
    if (!saved) {
      setConfirm(false)
      return
    }
    try {
      await complete.mutateAsync(saved.id)
      toast.success(editor.beMode ? `Đã trả hàng phiếu ${saved.code} — tồn kho đã cập nhật` : `Đã trả hàng phiếu ${saved.code} — tồn kho và công nợ NCC đã cập nhật`)
      allowNextLeave()
      navigate({ to: '/purchase-returns', search: { expand: saved.id } })
    } catch (error) {
      onError(error, 'Hoàn thành phiếu thất bại')
      if (wasNew) goDoc(saved.id) // confirm lỗi: tới phiếu nháp đã tạo
    } finally {
      setConfirm(false)
    }
  }

  const a = editor.amounts
  // BE: lý do trả hàng bắt buộc ≤1000 (người trả / tiền không áp dụng).
  const beReason = editor.header.reason.trim()
  const beBlock = !beReason ? 'Nhập lý do trả hàng' : beReason.length > 1000 ? 'Lý do tối đa 1000 ký tự' : undefined
  const block = editor.lines.length === 0 ? 'Phiếu chưa có hàng nào'
    : editor.over ? 'Có dòng vượt số còn trả được / tồn — sửa ô tô đỏ'
      : !editor.header.supplierId ? 'Chọn nhà cung cấp'
        : editor.beMode ? beBlock
          : !editor.header.returnerId ? 'Chọn người trả'
            : a.supplierPaid > a.totalAmount ? 'Tiền NCC trả lớn hơn NCC cần trả'
              : undefined

  if (!canWrite) return null
  return (
    <div className='space-y-2'>
      <div className='grid grid-cols-2 gap-2'>
        {!(editor.beMode && doc) && <Button variant='outline' className='h-12' disabled={busy || !!block || (!!doc && !editor.dirty)}
          onClick={() => void save().then((s) => s && toast.success(`Đã lưu phiếu ${s.code}`))}>
          {saving ? <Loader2 className='size-4 animate-spin' /> : <Save className='size-4' />} Lưu tạm
        </Button>}
        <span title={block} className={editor.beMode && doc ? 'col-span-2 grid' : 'grid'}>
          <Button className='h-12' disabled={busy || !!block} onClick={() => setConfirm(true)}>
            <Check className='size-4' /> Hoàn thành
          </Button>
        </span>
      </div>
      {block && editor.lines.length > 0 && (
        // Lý do bị khoá: hộp vàng có biểu tượng, không để chữ xám dễ bị bỏ qua.
        <p className='flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400'>
          <AlertCircle className='size-3.5 shrink-0' /> {block}
        </p>
      )}
      {doc && canCancelPurchaseReturn(session, doc) && (
        <Button variant='link' size='sm' className='text-destructive h-auto p-0' onClick={() => requestCancel(doc)}>
          Hủy phiếu
        </Button>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Hoàn thành phiếu trả hàng nhập?'
        desc={editor.beMode
          ? 'Tồn kho bị trừ theo từng lô. Công nợ nhà cung cấp không tự giảm và phiếu đã hoàn thành không huỷ được.'
          : `Tồn kho bị trừ theo từng lô, công nợ NCC giảm ${Math.round(a.debtAmount).toLocaleString('vi-VN')} và phiếu được xếp vào hàng đợi liên thông CSDL Dược Quốc gia.`}
        confirmText='Hoàn thành'
        cancelBtnText='Xem lại'
        isLoading={busy}
        handleConfirm={() => void doComplete()}
      />
      {cancelDialog}
    </div>
  )
}
