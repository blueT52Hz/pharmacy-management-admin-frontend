import { useState } from 'react'
import { toast } from 'sonner'
import { useCan } from '@/hooks/use-can'
import type { CreateStockTransferInput, StockTransferDetail } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useDrugs } from '@/api/hooks/use-drugs'
import {
  useCreateStockTransfer,
  useTransferDestinations,
  useUpdateStockTransfer,
} from '@/api/hooks/use-stock-transfers'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { TransferLineEditor } from './transfer-line-editor'
import { emptyLine, lineIssue, type LineDraft } from './transfer-line-rules'
import { SCROLL_BODY, SCROLL_SHEET_CONTENT } from '@/components/ui/scroll-layout'

/** BE `CreateTransferDto.note`: bắt buộc, ≤1000 ký tự. */
const NOTE_MAX = 1000

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Có = sửa nháp; không có = tạo mới. */
  currentRow?: StockTransferDetail
  /** Gọi sau khi lưu nháp để hỏi "Gửi duyệt luôn?". */
  onSaved: (transfer: StockTransferDetail) => void
}

const toDraft = (t: StockTransferDetail): LineDraft[] =>
  t.lines.map((l) => ({ drugId: l.drugId, lotId: l.lotId, qtyInBase: l.qtyInBase }))

export function TransferFormSheet({ open, onOpenChange, currentRow, onSaved }: Props) {
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  // Chi nhánh gửi chỉ đọc: tạo mới lấy chi nhánh đang chọn, sửa giữ chi nhánh của phiếu.
  const fromBranchId = currentRow?.fromBranchId ?? selectedBranchId ?? ''
  const be = isRealDomain('stock-transfer')

  const { data: branches = [] } = useBranches()
  // Chế độ BE: `GET /branch` bị ép theo phạm vi (PM chỉ thấy chi nhánh mình) → nơi nhận lấy từ `/transfer/destinations`.
  // F19: chỉ gọi khi form đang mở và có quyền lập phiếu — sheet luôn mount nên trước đây nhân viên (không có
  // transfer:create) vào màn Điều chuyển là nhận 403.
  const canCreate = useCan('transfer:create')
  const { data: destinations } = useTransferDestinations(be && open && canCreate)
  const { data: drugPage } = useDrugs({ page: 1, pageSize: 200 })
  const createTransfer = useCreateStockTransfer()
  const updateTransfer = useUpdateStockTransfer()

  const [toBranchId, setToBranchId] = useState(currentRow?.toBranchId ?? '')
  const [note, setNote] = useState(currentRow?.note ?? '')
  const [lines, setLines] = useState<LineDraft[]>(
    currentRow ? toDraft(currentRow) : [emptyLine()]
  )
  const [submitted, setSubmitted] = useState(false)

  const drugs = (drugPage?.items ?? []).filter(
    (d) => d.status === 'active' || lines.some((l) => l.drugId === d.id)
  )
  const fromName = branches.find((b) => b.id === fromBranchId)?.name ?? ''
  // Loại chi nhánh gửi: không chuyển về chính mình.
  const receivers = (be ? (destinations ?? []) : branches).filter((b) => b.id !== fromBranchId)

  const reset = () => {
    setToBranchId(currentRow?.toBranchId ?? '')
    setNote(currentRow?.note ?? '')
    setLines(currentRow ? toDraft(currentRow) : [emptyLine()])
    setSubmitted(false)
  }

  const handleSave = async () => {
    setSubmitted(true)
    if (!toBranchId) {
      toast.error('Chưa chọn chi nhánh nhận')
      return
    }
    // BE (audit v2.1): lý do chuyển bắt buộc khi tạo/sửa, ≤1000 ký tự — ghi vào nhật ký lúc lập và lúc xuất hàng.
    if (!note.trim()) {
      toast.error('Nhập lý do chuyển')
      return
    }
    if (note.trim().length > NOTE_MAX) {
      toast.error(`Lý do chuyển tối đa ${NOTE_MAX} ký tự`)
      return
    }
    const badIndex = lines.findIndex((l) => lineIssue(l) !== null)
    if (badIndex >= 0) {
      toast.error(`Dòng ${badIndex + 1}: ${lineIssue(lines[badIndex])}`)
      return
    }
    const input: CreateStockTransferInput = {
      fromBranchId,
      toBranchId,
      note: note.trim(),
      lines,
    }
    try {
      const saved = currentRow
        ? await updateTransfer.mutateAsync({ id: currentRow.id, input })
        : await createTransfer.mutateAsync(input)
      toast.success(be ? `Đã tạo phiếu ${saved.code}` : `Đã lưu phiếu nháp ${saved.code}`)
      reset()
      onSaved(saved)
    } catch (error) {
      // EXPIRED_LOT, INSUFFICIENT_STOCK...: message chỉ rõ dòng/lô nên hiện nguyên văn.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const isPending = createTransfer.isPending || updateTransfer.isPending

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        reset()
      }}
    >
      <SheetContent className={`${SCROLL_SHEET_CONTENT} w-full sm:max-w-3xl`}>
        <SheetHeader className='text-start'>
          <SheetTitle>
            {currentRow ? `Sửa phiếu ${currentRow.code}` : 'Tạo phiếu điều chuyển'}
          </SheetTitle>
          <SheetDescription>
            {be
              ? 'Phiếu chờ gửi hàng; kho gửi bị trừ khi bấm Gửi hàng.'
              : 'Phiếu lưu ở trạng thái nháp. Hàng chỉ bị trừ khỏi kho gửi khi phiếu được duyệt.'}
          </SheetDescription>
        </SheetHeader>

        <div className={`${SCROLL_BODY} space-y-5 px-4`}>
          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='space-y-2'>
              <Label>Chi nhánh gửi</Label>
              <Input value={fromName} readOnly disabled />
            </div>
            <div className='space-y-2'>
              <Label>Chi nhánh nhận *</Label>
              <Select value={toBranchId} onValueChange={setToBranchId}>
                <SelectTrigger className='w-full' aria-invalid={submitted && !toBranchId}>
                  <SelectValue placeholder='Chọn chi nhánh nhận' />
                </SelectTrigger>
                <SelectContent>
                  {receivers.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-2 sm:col-span-2'>
              <Label htmlFor='transfer-note'>Lý do chuyển *</Label>
              <Textarea
                id='transfer-note'
                rows={2}
                maxLength={NOTE_MAX}
                placeholder='Ví dụ: bổ sung hàng cho chi nhánh nhận'
                aria-invalid={submitted && !note.trim()}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <TransferLineEditor
            value={lines}
            onChange={setLines}
            fromBranchId={fromBranchId}
            drugs={drugs}
            showAllErrors={submitted}
          />
        </div>

        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Huỷ</Button>
          </SheetClose>
          <Button onClick={handleSave} disabled={isPending || !fromBranchId}>
            {be ? 'Tạo phiếu' : 'Lưu nháp'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
