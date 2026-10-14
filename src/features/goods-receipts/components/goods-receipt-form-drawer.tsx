import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import type {
  CreateGoodsReceiptInput,
  GoodsReceiptWithLines,
} from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useDrugs } from '@/api/hooks/use-drugs'
import {
  useCreateGoodsReceipt,
  useUpdateGoodsReceipt,
} from '@/api/hooks/use-goods-receipts'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { useUnits } from '@/api/hooks/use-units'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { Form } from '@/components/ui/form'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { GoodsReceiptHeaderFields } from './goods-receipt-header-fields'
import { GoodsReceiptLineEditor } from './goods-receipt-line-editor'
import { GoodsReceiptPayNowField } from './goods-receipt-pay-now-field'
import {
  emptyLine,
  headerDefaults,
  headerSchema,
  lineIssue,
  type HeaderValues,
  type LineDraft,
} from './goods-receipt-line-rules'
import { useNewForInitialLine } from './use-new-for-initial-line'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Có = sửa (hoặc xem nếu readOnly); không có = tạo mới. */
  currentRow?: GoodsReceiptWithLines
  /** Xem chi tiết: phiếu đã xác nhận/huỷ không sửa được. */
  readOnly?: boolean
  /** Tạo từ nút "Nhập hàng": điền sẵn 1 dòng hàng này (đơn vị gốc). */
  initialDrugId?: string
  /** Gọi sau khi lưu nháp thành công để hỏi "Xác nhận phiếu luôn?". */
  onSaved: (receipt: GoodsReceiptWithLines) => void
}

const toDraft = (r: GoodsReceiptWithLines): LineDraft[] =>
  r.lines.map((l) => ({
    drugId: l.drugId,
    unitId: l.unitId,
    qty: l.qty,
    unitCost: l.unitCost,
    lotNumber: l.lotNumber,
    mfgDate: l.mfgDate,
    expDate: l.expDate,
  }))

/** Phiếu đã lưu với Tiền trả ≠ tổng = người dùng đã sửa tay → giữ số đó; bằng tổng → tiếp tục theo tổng. */
const payWasEdited = (r?: GoodsReceiptWithLines) => Boolean(r && r.payNow !== r.totalAmount)

export function GoodsReceiptFormDrawer({
  open,
  onOpenChange,
  currentRow,
  readOnly,
  initialDrugId,
  onSaved,
}: Props) {
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  // Tạo mới: chi nhánh đang chọn. Sửa/xem: giữ chi nhánh của phiếu.
  const branchId = currentRow?.branchId ?? selectedBranchId ?? ''

  const { data: branches = [] } = useBranches()
  const { data: suppliers = [] } = useSuppliers()
  const { data: drugPage } = useDrugs({ page: 1, pageSize: 200 })
  const { data: units = [] } = useUnits()
  const createReceipt = useCreateGoodsReceipt()
  const updateReceipt = useUpdateGoodsReceipt()

  const form = useForm<HeaderValues>({
    resolver: zodResolver(headerSchema),
    defaultValues: currentRow
      ? {
          branchId: currentRow.branchId,
          supplierId: currentRow.supplierId,
          invoiceNo: currentRow.invoiceNo ?? '',
          receiptDate: currentRow.receiptDate,
          note: currentRow.note ?? '',
        }
      : headerDefaults(branchId),
  })
  const [lines, setLines] = useState<LineDraft[]>(
    currentRow ? toDraft(currentRow) : [emptyLine()]
  )
  const [submitted, setSubmitted] = useState(false)
  // Tiền trả NCC: phiếu mới mặc định = tổng (theo tổng cho tới khi sửa tay); phiếu đã lưu giữ số đã lưu.
  const [payNow, setPayNow] = useState(currentRow?.payNow ?? 0)
  const [payTouched, setPayTouched] = useState(payWasEdited(currentRow))
  const total = lines.reduce((sum, l) => sum + l.qty * l.unitCost, 0)
  const effectivePay = payTouched ? payNow : total

  const allDrugs = drugPage?.items ?? []
  useNewForInitialLine({
    open,
    drugId: currentRow ? undefined : initialDrugId,
    drugs: allDrugs,
    loaded: !!drugPage,
    setLines,
    onMissing: () => {
      toast.error('Không tìm thấy hàng hóa để nhập')
      onOpenChange(false)
    },
  })
  // Thuốc ngừng kinh doanh không nhập thêm được, trừ khi phiếu này đã có sẵn.
  const usedDrugIds = new Set(lines.map((l) => l.drugId))
  const drugs = allDrugs.filter(
    (d) => d.status === 'active' || usedDrugIds.has(d.id)
  )
  const supplierOptions = suppliers.filter(
    (s) => s.isActive || s.id === currentRow?.supplierId
  )
  const branchName = branches.find((b) => b.id === branchId)?.name ?? ''

  const reset = () => {
    form.reset()
    setLines(currentRow ? toDraft(currentRow) : [emptyLine()])
    setSubmitted(false)
    setPayNow(currentRow?.payNow ?? 0)
    setPayTouched(payWasEdited(currentRow))
  }

  const onSubmit = async (header: HeaderValues) => {
    setSubmitted(true)
    // Hàng không theo lô (trackLots=false) không bắt buộc số lô/NSX/HSD.
    const tracksLots = (l: LineDraft) =>
      drugs.find((d) => d.id === l.drugId)?.trackLots ?? true
    const badIndex = lines.findIndex((l) => lineIssue(l, tracksLots(l)) !== null)
    if (badIndex >= 0) {
      toast.error(
        `Dòng ${badIndex + 1}: ${lineIssue(lines[badIndex], tracksLots(lines[badIndex]))}`
      )
      return
    }
    const input: CreateGoodsReceiptInput = {
      ...header,
      branchId,
      invoiceNo: header.invoiceNo?.trim() || undefined,
      note: header.note?.trim() || undefined,
      payNow: effectivePay,
      // Chuẩn hoá: dòng hàng không lô gửi chuỗi rỗng, server gán lô mặc định.
      lines: lines.map((l) =>
        tracksLots(l) ? l : { ...l, lotNumber: '', mfgDate: '', expDate: '' }
      ),
    }
    try {
      const saved = currentRow
        ? await updateReceipt.mutateAsync({ id: currentRow.id, input })
        : await createReceipt.mutateAsync(input)
      toast.success(`Đã lưu phiếu nháp ${saved.code}`)
      reset()
      onSaved(saved)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const isPending = createReceipt.isPending || updateReceipt.isPending
  const title = readOnly
    ? `Phiếu nhập ${currentRow?.code ?? ''}`
    : currentRow
      ? `Sửa phiếu nhập ${currentRow.code}`
      : 'Tạo phiếu nhập'

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        reset()
      }}
    >
      <SheetContent className='flex w-full flex-col sm:max-w-3xl'>
        <SheetHeader className='text-start'>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>
            {readOnly
              ? 'Phiếu đã xác nhận hoặc đã huỷ chỉ để xem, không sửa được.'
              : 'Phiếu được lưu ở trạng thái nháp. Chỉ khi xác nhận hàng mới được cộng vào tồn kho.'}
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id='goods-receipt-form'
            onSubmit={form.handleSubmit(onSubmit, () => setSubmitted(true))}
            className='flex-1 space-y-5 overflow-y-auto px-4'
          >
            <GoodsReceiptHeaderFields
              form={form}
              branchName={branchName}
              suppliers={supplierOptions}
              disabled={readOnly}
            />
            <GoodsReceiptLineEditor
              value={lines}
              onChange={setLines}
              drugs={drugs}
              units={units}
              showAllErrors={submitted}
              disabled={readOnly}
            />
            <GoodsReceiptPayNowField
              total={total}
              value={effectivePay}
              onChange={(v) => { setPayNow(v); setPayTouched(true) }}
              readOnly={readOnly}
              receipt={currentRow}
            />
          </form>
        </Form>
        {readOnly && currentRow && (
          <div className='px-4'>
            <DqgStatusBlock docType='stock_in' docId={currentRow.id} />
          </div>
        )}
        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Đóng</Button>
          </SheetClose>
          {!readOnly && (
            <Button
              form='goods-receipt-form'
              type='submit'
              disabled={isPending || !branchId}
            >
              Lưu nháp
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
