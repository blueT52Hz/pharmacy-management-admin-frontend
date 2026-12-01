import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import type { PurchaseReturnDetail } from '@/api/contract'
import { usePurchaseReturn } from '@/api/hooks/use-purchase-returns'
import { isRealDomain } from '@/api/real-domains'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { toLocalInput } from '@/lib/local-datetime-input'
import { canWritePurchaseReturn } from '@/lib/purchase-return-permissions'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { ExcelButton, ExcelEmptyBlock } from '@/components/stock-doc/doc-excel-import-ui'
import { DocCollapsiblePanel } from '@/components/stock-doc/doc-collapsible-panel'
import { DocDrugSearch, type PickedDrug } from '@/components/stock-doc/doc-drug-search'
import { useDocDraft } from '@/components/stock-doc/use-doc-draft'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { PurchaseReturnEditorActions } from './purchase-return-editor-actions'
import { PurchaseReturnEditorTable } from './purchase-return-editor-table'
import { PurchaseReturnSidePanel } from './purchase-return-side-panel'
import { downloadPrTemplate, usePurchaseReturnExcelImport } from './use-purchase-return-excel-import'
import { usePurchaseReturnEditor } from './use-purchase-return-editor'
import { DocLineLimitNote } from '@/components/stock-doc/doc-line-limit-note'
import { MAX_DOC_LINES, lineLimitMessage } from '@/components/stock-doc/doc-excel-resolve'

/** /purchase-returns/new (?receiptId= trả theo phiếu, ?copyFrom= sao chép) và /purchase-returns/$id (phiếu tạm). */
export function PurchaseReturnEditorPage({ id, receiptId, copyFrom }: { id?: string; receiptId?: string; copyFrom?: string }) {
  const navigate = useNavigate()
  const { data: doc, isLoading, isError } = usePurchaseReturn(id)
  const { data: source, isLoading: sourceLoading } = usePurchaseReturn(id ? undefined : copyFrom)
  // Phiếu đã trả / đã huỷ: xem ở danh sách (panel mở sẵn), lọc đúng ngày + mã + trạng thái để chắc chắn thấy dòng.
  useEffect(() => {
    if (!doc || doc.status === 'draft') return
    const day = toLocalInput(doc.returnedAt).slice(0, 10)
    navigate({ to: '/purchase-returns', search: { expand: doc.id, code: doc.code, from: day, to: day, statuses: [doc.status] }, replace: true })
  }, [doc, navigate])
  // Cả BE lẫn mock trả được theo phiếu nhập (BE: `GET /stock-adjustment/returnable/:receiptId`).
  const effReceipt = doc?.goodsReceiptId ?? receiptId ?? source?.goodsReceiptId
  const waiting = (!!id && (isLoading || (!!doc && doc.status !== 'draft'))) || (!!copyFrom && !id && sourceLoading)
  return (
    <>
      <Header fixed>
        <span className='me-auto' />
        <ThemeSwitch />
        <ProfileDropdown />
      </Header>
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        {waiting ? <Skeleton className='h-full w-full' /> : id && (isError || !doc) ? (
          <div className='m-auto text-center'>
            <p className='font-medium'>Không tìm thấy phiếu trả hàng nhập</p>
            <Button variant='link' asChild><Link to='/purchase-returns'>Về danh sách</Link></Button>
          </div>
        ) : (
          <EditorBody key={effReceipt ?? 'quick'} doc={doc} receiptId={effReceipt} copySource={source} />
        )}
      </Main>
    </>
  )
}

function EditorBody({ doc, receiptId, copySource }: { doc?: PurchaseReturnDetail; receiptId?: string; copySource?: PurchaseReturnDetail }) {
  const navigate = useNavigate()
  const session = useSession()
  const me = useAuthStore((s) => s.auth.user)
  const selectedBranch = useBranchStore((s) => s.selectedBranchId)
  // Phiếu mới GHIM chi nhánh lúc mở trang (chi nhánh có thể nạp trễ: null → giá trị).
  const [pinnedBranch, setPinnedBranch] = useState(selectedBranch)
  useEffect(() => {
    if (!pinnedBranch && selectedBranch) setPinnedBranch(selectedBranch)
  }, [pinnedBranch, selectedBranch])
  const branchId = doc?.branchId ?? pinnedBranch
  const canWrite = !!session && !!branchId && canWritePurchaseReturn(session, { branchId })
  // BE: phiếu nháp sửa được (PUT); phiếu đã trả/huỷ chỉ đọc.
  const readOnly = !canWrite || (isRealDomain('purchase-return') && !!doc && doc.status !== 'draft')
  const editor = usePurchaseReturnEditor({ doc, branchId, meId: me?.id ?? '', readOnly, receiptId })
  const excel = usePurchaseReturnExcelImport(editor, branchId)
  const { allowNextLeave, dialog: leaveDialog } = useLeaveGuard(
    editor.dirty && !readOnly,
    'Phiếu trả hàng nhập có thay đổi chưa lưu. Nếu rời trang, các thay đổi này sẽ bị bỏ.',
    // Gọi lúc bấm "Tải lại" (sau render) nên dùng `draft` khai báo bên dưới được.
    () => draft.clear()
  )
  const copied = useRef(false)
  const draft = useDocDraft({
    key: me && branchId && canWrite ? `${me.id}:purchase-return:${doc?.id ?? 'new'}:${receiptId ?? 'quick'}:${branchId}` : null,
    dirty: editor.dirty && !readOnly,
    snapshot: editor.draftSnapshot,
    restore: (s) => {
      copied.current = true
      editor.restoreDraft(s)
    },
  })
  /** Lưu/hoàn thành/huỷ xong, sắp điều hướng: bỏ nháp + cho qua chặn rời trang. */
  const leaveAfterSave = () => {
    draft.clear()
    allowNextLeave()
  }
  const [highlight, setHighlight] = useState<string | null>(null)

  // Phiếu mới: đổi chi nhánh → về danh sách (có hỏi nếu dirty).
  useEffect(() => {
    if (!doc && pinnedBranch && selectedBranch && selectedBranch !== pinnedBranch) navigate({ to: '/purchase-returns' })
  }, [doc, pinnedBranch, selectedBranch, navigate])
  // Phiếu nhập gốc không trả được (chưa nhập / khác chi nhánh / không quyền) → báo rõ.
  const rbError = editor.returnable.error
  useEffect(() => {
    if (rbError) toast.error(getApiError(rbError)?.message ?? 'Không tải được phiếu nhập gốc')
  }, [rbError])
  // Sao chép: chạy một lần khi đã có dữ liệu nguồn; nháp thắng ?copyFrom. `editor` đổi mỗi render — cờ `copied` chặn lặp.
  useEffect(() => {
    if (doc || !copySource || copied.current || draft.pending) return
    copied.current = true
    editor.applyCopy(copySource)
  }, [doc, copySource, editor, draft.pending])

  // Như KiotViet: chọn thuốc (kể cả đã có) = +1; con trỏ ở lại ô tìm để quét tiếp.
  const pick = (d: PickedDrug) => {
    if (editor.lines.length >= MAX_DOC_LINES && !editor.groups.some((g) => g.drugId === d.id)) return toast.error(lineLimitMessage())
    if (!editor.addDrug(d.id)) {
      toast.error(`${d.name} không còn lô tồn ở chi nhánh`)
      return
    }
    setHighlight(d.id)
    setTimeout(() => setHighlight((h) => (h === d.id ? null : h)), 1500)
    setTimeout(() => document.getElementById(`pr-drug-${d.id}`)?.scrollIntoView({ block: 'center' }), 30)
  }
  const quickPick = !readOnly && !receiptId
  const receiptCode = receiptId ? (editor.returnable.data?.receiptCode ?? doc?.goodsReceiptCode) : undefined
  const rb = editor.returnable.data
  const nothingLeft = !doc && !!rb && rb.lines.every((l) => l.maxReturnable === 0)

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 lg:flex-row'>
      {quickPick && excel.element}
      {leaveDialog}
      {draft.dialog}
      <section className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
        <div data-tour='purchase-returns-editor-header' className='flex flex-wrap items-center gap-2'>
          <Button variant='ghost' size='icon' aria-label='Về danh sách phiếu trả hàng nhập' onClick={() => navigate({ to: '/purchase-returns' })}>
            <ArrowLeft className='size-5' />
          </Button>
          <h2 className='me-2 text-xl font-bold tracking-tight'>Trả hàng nhập</h2>
          {quickPick && (
            <>
              <DocDrugSearch branchId={branchId} scope='branch-in-stock' onPick={pick} />
              {editor.groups.length > 0 && <ExcelButton open={excel.open} busy={excel.busy} />}
              <DocLineLimitNote count={editor.lines.length} />
            </>
          )}
          {canWrite && readOnly && <span className='text-muted-foreground text-sm'>Phiếu đã trả / đã huỷ chỉ xem.</span>}
          {nothingLeft && <span className='text-destructive text-sm'>Phiếu nhập {receiptCode} đã trả hết hàng hoặc hết tồn.</span>}
        </div>
        <PurchaseReturnEditorTable
          groups={editor.groups}
          readOnly={readOnly}
          fixedRows={!!receiptId}
          itemNotes={editor.header.itemNotes}
          highlightId={highlight}
          onNote={editor.setItemNote}
          onQty={editor.setLotQty}
          onPrice={editor.setPrice}
          onRemove={editor.removeDrug}
          emptyContent={quickPick ? (
            <ExcelEmptyBlock open={excel.open} busy={excel.busy} onTemplate={downloadPrTemplate} hint='hoặc thêm hàng bằng ô tìm kiếm (F3)' />
          ) : undefined}
        />
      </section>
      <DocCollapsiblePanel storageKey='purchase-return-panel-collapsed'>
        <PurchaseReturnSidePanel
          doc={doc}
          editor={editor}
          branchId={branchId}
          readOnly={readOnly}
          receiptCode={receiptCode}
          actions={<PurchaseReturnEditorActions doc={doc} editor={editor} branchId={branchId} canWrite={canWrite} allowNextLeave={leaveAfterSave} />}
        />
      </DocCollapsiblePanel>
    </div>
  )
}
