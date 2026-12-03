import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { AlertCircle, ArrowLeft, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { useBranches } from '@/api/hooks/use-branches'
import {
  useCreateStockTransfer,
  useStockTransfer,
  useTransferDestinations,
  useUpdateStockTransfer,
} from '@/api/hooks/use-stock-transfers'
import { isRealDomain } from '@/api/real-domains'
import { isDqgLocked, type StockTransferDetail } from '@/api/contract'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { canApproveLike, canDraft, canSubmit } from '@/lib/transfer-permissions'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { DocCollapsiblePanel } from '@/components/stock-doc/doc-collapsible-panel'
import { DocDrugSearch, type PickedDrug } from '@/components/stock-doc/doc-drug-search'
import { MAX_DOC_LINES, lineLimitMessage } from '@/components/stock-doc/doc-excel-resolve'
import { ExcelButton, ExcelEmptyBlock } from '@/components/stock-doc/doc-excel-import-ui'
import { DocLineLimitNote } from '@/components/stock-doc/doc-line-limit-note'
import { useDocDraft } from '@/components/stock-doc/use-doc-draft'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { NOTE_MAX, TransferSidePanel } from './transfer-side-panel'
import { TransferEditorTable } from './transfer-editor-table'
import { downloadTfTemplate, useTransferExcelImport } from './use-transfer-excel-import'
import { useTransferEditor } from './use-transfer-editor'

/** Phiếu còn sửa được: BE = chờ gửi hàng (PENDING, chưa bị khoá liên thông); mock = nháp. */
const isEditable = (t: StockTransferDetail) => (isRealDomain('stock-transfer') ? t.status === 'pending' && !isDqgLocked(t) : t.status === 'draft')

/** /stock-transfers/new (id undefined) và /stock-transfers/$id (sửa phiếu chờ gửi). */
export function TransferEditorPage({ id }: { id?: string }) {
  const { data: doc, isLoading, isError } = useStockTransfer(id)
  return (
    <>
      <Header fixed>
        <span className='me-auto' />
        <ThemeSwitch />
        <ProfileDropdown />
      </Header>
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        {id && isLoading ? (
          <Skeleton className='h-full w-full' />
        ) : id && (isError || !doc) ? (
          <div className='m-auto text-center'>
            <p className='font-medium'>Không tìm thấy phiếu điều chuyển</p>
            <Button variant='link' asChild><Link to='/stock-transfers'>Về danh sách</Link></Button>
          </div>
        ) : (
          <TransferEditorBody doc={doc} />
        )}
      </Main>
    </>
  )
}

function TransferEditorBody({ doc }: { doc: StockTransferDetail | undefined }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const session = useSession()
  const me = useAuthStore((s) => s.auth.user)
  const selectedBranch = useBranchStore((s) => s.selectedBranchId)
  const be = isRealDomain('stock-transfer')
  // Phiếu mới GHIM chi nhánh gửi lúc mở trang (chi nhánh có thể nạp trễ: null → giá trị).
  const [pinnedBranch, setPinnedBranch] = useState(selectedBranch)
  if (!pinnedBranch && selectedBranch) setPinnedBranch(selectedBranch)
  const fromBranchId = doc?.fromBranchId ?? pinnedBranch
  const mayCreate = !!session && !!fromBranchId && canDraft(session, { fromBranchId })
  const [submitted, setSubmitted] = useState(false)

  const { data: branches = [] } = useBranches()
  // Chế độ BE: `GET /branch` bị ép theo phạm vi → nơi nhận lấy từ `/transfer/destinations`.
  const { data: destinations } = useTransferDestinations(be && mayCreate)
  const fromName = branches.find((b) => b.id === fromBranchId)?.name ?? ''
  const receivers = (be ? (destinations ?? []) : branches).filter((b) => b.id !== fromBranchId)

  const editor = useTransferEditor(doc, fromBranchId)
  const create = useCreateStockTransfer()
  const update = useUpdateStockTransfer()
  const saving = create.isPending || update.isPending
  // `draft` khai báo sau `useLeaveGuard` (nháp cần `editor`), nên xoá nháp khi "Tải lại" đi qua ref.
  const clearDraft = useRef<() => void>(() => {})
  const { allowNextLeave, dialog: leaveDialog } = useLeaveGuard(
    editor.dirty,
    'Phiếu điều chuyển có thay đổi chưa lưu. Nếu rời trang, các thay đổi này sẽ bị bỏ.',
    () => clearDraft.current()
  )
  const draft = useDocDraft({
    key: me && fromBranchId && mayCreate ? `${me.id}:transfer:${doc?.id ?? 'new'}:${fromBranchId}` : null,
    dirty: editor.dirty,
    snapshot: editor.draftSnapshot,
    restore: editor.restoreDraft,
  })
  useEffect(() => {
    clearDraft.current = draft.clear
  })
  const excel = useTransferExcelImport(editor, fromBranchId)
  const [highlight, setHighlight] = useState<string | null>(null)

  // Phiếu mới: đổi chi nhánh làm việc → về danh sách (có hỏi nếu dirty).
  useEffect(() => {
    if (!doc && pinnedBranch && selectedBranch && selectedBranch !== pinnedBranch) navigate({ to: '/stock-transfers' })
  }, [doc, pinnedBranch, selectedBranch, navigate])

  // Phiếu đã gửi / nhận / huỷ (hoặc mở nhầm bằng đường dẫn): không sửa được → về danh sách và mở chi tiết.
  const locked = !!doc && !isEditable(doc)
  useEffect(() => {
    if (locked) navigate({ to: '/stock-transfers', search: { view: doc.id }, replace: true })
  }, [locked, doc, navigate])

  const focusDrug = (drugId: string) => {
    setHighlight(drugId)
    setTimeout(() => setHighlight((h) => (h === drugId ? null : h)), 1500)
  }
  // Như các phiếu khác: chọn hàng (kể cả đã có) = +1, FEFO tự chọn lô; con trỏ ở lại ô tìm để quét tiếp.
  const pick = (d: PickedDrug) => {
    if (editor.projectedLines(d.id) > MAX_DOC_LINES) return toast.error(lineLimitMessage())
    const r = editor.addDrug(d.id)
    if (!r.hasLot) toast.error(`${d.name} không còn lô tồn khả dụng (còn hạn) ở chi nhánh gửi`)
    else if (r.left > 0) toast.error(`${d.name} đã lấy hết tồn khả dụng của các lô`)
    else focusDrug(d.id)
  }

  const note = editor.header.note.trim()
  const badLine = editor.lines.findIndex((l) => !Number.isInteger(l.qty) || l.qty <= 0)
  const block =
    editor.lines.length === 0 ? 'Phiếu chưa có hàng nào'
      : badLine >= 0 ? `Dòng ${badLine + 1}: số lượng phải lớn hơn 0`
        : editor.over ? 'Có lô vượt tồn hoặc không còn khả dụng — sửa ở ô tô đỏ'
          : !editor.header.toBranchId ? 'Chọn chi nhánh nhận'
            : !note ? 'Nhập lý do chuyển'
              : note.length > NOTE_MAX ? `Lý do chuyển tối đa ${NOTE_MAX} ký tự`
                : undefined

  const onSave = async () => {
    setSubmitted(true)
    if (block || !fromBranchId) return toast.error(block ?? 'Chưa chọn chi nhánh gửi')
    try {
      const input = editor.toInput(fromBranchId)
      const saved = doc ? await update.mutateAsync({ id: doc.id, input }) : await create.mutateAsync(input)
      toast.success(be ? (doc ? `Đã lưu phiếu ${saved.code}` : `Đã tạo phiếu ${saved.code}`) : `Đã lưu phiếu nháp ${saved.code}`)
      // Làm mới cache chi tiết ngay: `?ship=` đọc cache này, tránh hiện nơi nhận / dòng hàng của bản cũ.
      qc.setQueryData(['stock-transfers', 'detail', saved.id], saved)
      draft.clear()
      allowNextLeave()
      // Hỏi "Gửi hàng luôn?" ở danh sách (chỉ khi người dùng có quyền gửi): `ship` = id phiếu vừa lưu.
      const mayShip = !!session && (be ? canApproveLike(session, saved) : canSubmit(session, saved))
      navigate({ to: '/stock-transfers', search: mayShip ? { ship: saved.id } : {} })
    } catch (error) {
      // EXPIRED_LOT, INSUFFICIENT_STOCK...: message chỉ rõ dòng/lô nên hiện nguyên văn.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  // "Toàn chuỗi" (chưa chọn chi nhánh) → không biết chi nhánh gửi: nhắc thay vì hiện trang chỉ đọc im lặng.
  if (!doc && !fromBranchId) {
    return (
      <div className='m-auto text-center'>
        <p className='font-medium'>Chọn chi nhánh gửi ở bộ chọn chi nhánh trước khi lập phiếu</p>
        <Button variant='link' asChild><Link to='/stock-transfers'>Về danh sách</Link></Button>
      </div>
    )
  }
  const readOnly = !mayCreate || locked
  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 lg:flex-row'>
      {excel.element}
      {leaveDialog}
      {draft.dialog}
      <section className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
        <div data-tour='stock-transfers-editor-header' className='flex flex-wrap items-center gap-2'>
          <Button variant='ghost' size='icon' aria-label='Về danh sách phiếu điều chuyển' onClick={() => navigate({ to: '/stock-transfers' })}>
            <ArrowLeft className='size-5' />
          </Button>
          <h2 className='me-2 text-xl font-bold tracking-tight'>{doc ? `Sửa phiếu ${doc.code}` : 'Điều chuyển'}</h2>
          {!readOnly && (
            <>
              <DocDrugSearch branchId={fromBranchId} scope='branch-in-stock' onPick={pick} />
              {editor.lines.length > 0 && <ExcelButton open={excel.open} busy={excel.busy} />}
              <DocLineLimitNote count={editor.lines.length} />
            </>
          )}
        </div>
        <TransferEditorTable
          lines={editor.view}
          highlightId={highlight}
          onQty={editor.setQty}
          onCommit={editor.commitQty}
          onLot={editor.setLot}
          onRemove={editor.removeLine}
          emptyContent={
            readOnly ? undefined : (
              <ExcelEmptyBlock open={excel.open} busy={excel.busy} onTemplate={downloadTfTemplate} hint='hoặc thêm hàng bằng ô tìm kiếm (F3)' />
            )
          }
        />
      </section>
      <DocCollapsiblePanel storageKey='stock-transfer-panel-collapsed'>
        <TransferSidePanel
          doc={doc}
          editor={editor}
          fromName={fromName}
          receivers={receivers}
          showMissing={submitted}
          actions={
            readOnly ? null : (
              <div className='space-y-2'>
                <Button className='h-12 w-full' disabled={saving || (!!doc && !editor.dirty)} onClick={() => void onSave()}>
                  {saving ? <Loader2 className='size-4 animate-spin' /> : <Save className='size-4' />}
                  {doc ? 'Lưu thay đổi' : be ? 'Tạo phiếu' : 'Lưu nháp'}
                </Button>
                {block && (editor.lines.length > 0 || submitted) && (
                  <p className='flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400'>
                    <AlertCircle className='size-3.5 shrink-0' /> {block}
                  </p>
                )}
                <p className='text-muted-foreground text-xs'>
                  {be ? 'Phiếu chờ gửi hàng; kho gửi chỉ bị trừ khi bấm Gửi hàng.' : 'Phiếu lưu ở trạng thái nháp; hàng chỉ bị trừ khỏi kho gửi khi phiếu được duyệt.'}
                </p>
              </div>
            )
          }
        />
      </DocCollapsiblePanel>
    </div>
  )
}
