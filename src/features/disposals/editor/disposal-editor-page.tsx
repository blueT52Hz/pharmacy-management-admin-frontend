import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import type { DisposalDetail } from '@/api/contract'
import { useDisposal } from '@/api/hooks/use-disposals'
import { useSession } from '@/hooks/use-can'
import { canCompleteDisposal, canCreateDisposal } from '@/lib/disposal-permissions'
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
import { DocDrugPickerButton, type DocDrugPickerProps } from '@/components/stock-doc/doc-drug-picker'
import { stockRowsIndex } from '@/components/stock-doc/doc-drug-picker-filter'
import { ExcelButton, ExcelEmptyBlock } from '@/components/stock-doc/doc-excel-import-ui'
import { useDocDraft } from '@/components/stock-doc/use-doc-draft'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { DisposalEditorActions } from './disposal-editor-actions'
import { DisposalEditorTable } from './disposal-editor-table'
import { DisposalSidePanel } from './disposal-side-panel'
import { downloadDpTemplate, useDisposalExcelImport } from './use-disposal-excel-import'
import { useDisposalEditor } from './use-disposal-editor'

/** Danh sách chọn hàng: chỉ hàng còn tồn (bật sẵn), lô hết hạn/sắp hết hạn; cột HSD gần nhất. */
const PICKER: Pick<DocDrugPickerProps, 'filters' | 'defaultFilters' | 'expiryColumn'> = {
  filters: { inStock: true, nearExpiry: true },
  defaultFilters: { inStock: true },
  expiryColumn: true,
}

/** /disposals/new (id undefined, có thể ?copyFrom=) và /disposals/$id. */
export function DisposalEditorPage({ id, copyFrom }: { id?: string; copyFrom?: string }) {
  const { data: doc, isLoading, isError } = useDisposal(id)
  const { data: source } = useDisposal(id ? undefined : copyFrom)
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
            <p className='font-medium'>Không tìm thấy phiếu xuất huỷ</p>
            <Button variant='link' asChild><Link to='/disposals'>Về danh sách</Link></Button>
          </div>
        ) : (
          <DisposalEditorBody doc={doc} copySource={source} />
        )}
      </Main>
    </>
  )
}

function DisposalEditorBody({ doc, copySource }: { doc: DisposalDetail | undefined; copySource: DisposalDetail | undefined }) {
  const navigate = useNavigate()
  const session = useSession()
  const me = useAuthStore((s) => s.auth.user)
  const selectedBranch = useBranchStore((s) => s.selectedBranchId)
  // Phiếu mới GHIM chi nhánh lúc mở trang (chi nhánh có thể nạp trễ: null → giá trị) — như Kiểm kho.
  const [pinnedBranch, setPinnedBranch] = useState(selectedBranch)
  useEffect(() => {
    if (!pinnedBranch && selectedBranch) setPinnedBranch(selectedBranch)
  }, [pinnedBranch, selectedBranch])
  const branchId = doc?.branchId ?? pinnedBranch
  const mayCreate = !!session && !!branchId && canCreateDisposal(session, { branchId })
  const mayComplete = !!session && !!branchId && canCompleteDisposal(session, { branchId })
  // BE không có PUT (R6): phiếu đã lưu luôn chỉ đọc — chỉ còn Hoàn thành / Huỷ (có lý do).
  const readOnly = (doc ? doc.status !== 'draft' : false) || !mayCreate
  const editor = useDisposalEditor(doc, branchId, me?.id ?? '', readOnly)
  const { allowNextLeave, dialog: leaveDialog } = useLeaveGuard(
    editor.dirty && !readOnly,
    'Phiếu xuất huỷ có thay đổi chưa lưu. Nếu rời trang, các thay đổi này sẽ bị bỏ.',
    // Gọi lúc bấm "Tải lại" (sau render) nên dùng `draft` khai báo bên dưới được.
    () => draft.clear()
  )
  const excel = useDisposalExcelImport(editor)
  const [highlight, setHighlight] = useState<string | null>(null)
  // Sao chép chỉ một lần; nhận bản nháp cũng tính là đã sao chép (nháp thắng ?copyFrom).
  const copied = useRef(false)
  const draft = useDocDraft({
    key: me && branchId && mayCreate ? `${me.id}:disposal:${doc?.id ?? 'new'}:${branchId}` : null,
    disabled: !!doc && doc.status !== 'draft',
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

  // Phiếu mới: đổi chi nhánh → về danh sách (có hỏi nếu dirty).
  useEffect(() => {
    if (!doc && pinnedBranch && selectedBranch && selectedBranch !== pinnedBranch) navigate({ to: '/disposals' })
  }, [doc, pinnedBranch, selectedBranch, navigate])

  // Phiếu vừa bị người khác hoàn thành / huỷ: bỏ số chưa lưu để trang chỉ xem hiện đúng server.
  const { dirty, resetLocal } = editor
  useEffect(() => {
    if (doc && doc.status !== 'draft' && dirty) resetLocal()
  }, [doc, dirty, resetLocal])

  // Sao chép: khi tồn đã tải, thêm các thuốc của phiếu nguồn với cùng tổng SL (rải lại theo tồn hiện tại).
  // `editor` là object mới mỗi render — cờ `copied` bảo đảm chỉ chạy một lần.
  useEffect(() => {
    if (doc || !copySource || copied.current || draft.pending || editor.stockRows.length === 0) return
    copied.current = true
    const totals: Record<string, number> = {}
    for (const l of copySource.lines) totals[l.drugId] = (totals[l.drugId] ?? 0) + l.qty
    const r = editor.addDrugs(totals)
    editor.setHeader({ note: copySource.note ?? '', itemNotes: copySource.itemNotes ?? {} })
    if (r.noStock.length) toast.warning(`${r.noStock.length} hàng của phiếu ${copySource.code} không còn tồn, đã bỏ qua`)
  }, [doc, copySource, editor, draft.pending])

  /** Cuộn tới + nháy dòng thuốc. */
  const focusDrug = (drugId: string) => {
    setHighlight(drugId)
    setTimeout(() => setHighlight((h) => (h === drugId ? null : h)), 1500)
    // Chờ React vẽ dòng vừa thêm.
    setTimeout(() => document.getElementById(`dp-drug-${drugId}`)?.scrollIntoView({ block: 'center' }), 30)
  }
  // Như KiotViet: chọn thuốc (kể cả đã có) = +1; con trỏ ở lại ô tìm để quét tiếp.
  const pick = (d: PickedDrug) => {
    const r = editor.addDrugs({ [d.id]: 1 })
    if (r.noStock.length) toast.error(`${d.name} không còn lô tồn ở chi nhánh`)
    else focusDrug(d.id)
  }
  // Danh sách chọn: cùng `addDrugs` của ô tìm (+1 mỗi hàng, rải FEFO) — gọi MỘT lần cho cả nhóm vì addDrugs không cộng dồn qua nhiều lần gọi liền.
  const pickMany = (ds: PickedDrug[]) => {
    const r = editor.addDrugs(Object.fromEntries(ds.map((d) => [d.id, 1])))
    const miss = ds.filter((d) => r.noStock.includes(d.id))
    if (miss.length) toast.error(`${miss.map((d) => d.name).join(', ')} không còn lô tồn ở chi nhánh`)
    const first = ds.find((d) => !r.noStock.includes(d.id))
    if (first) focusDrug(first.id)
  }
  const stockIdx = stockRowsIndex(editor.stockRows)
  const pickerProps = { branchId, addedIds: editor.groups.map((g) => g.drugId), onAdd: pickMany, inStockIds: stockIdx.inStockIds, expiryOf: stockIdx.expiryOf, ...PICKER }

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 lg:flex-row'>
      {excel.element}
      {leaveDialog}
      {draft.dialog}
      <section className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
        <div data-tour='disposals-editor-header' className='flex flex-wrap items-center gap-2'>
          <Button variant='ghost' size='icon' aria-label='Về danh sách phiếu xuất huỷ' onClick={() => navigate({ to: '/disposals' })}>
            <ArrowLeft className='size-5' />
          </Button>
          <h2 className='me-2 text-xl font-bold tracking-tight'>Xuất huỷ</h2>
          {!readOnly && (
            <>
              <DocDrugSearch branchId={branchId} onPick={pick} />
              <DocDrugPickerButton {...pickerProps} />
              {editor.groups.length > 0 && <ExcelButton open={excel.open} busy={excel.busy} />}
            </>
          )}
        </div>
        <DisposalEditorTable
          groups={editor.groups}
          readOnly={readOnly}
          itemNotes={editor.header.itemNotes}
          onNote={editor.setItemNote}
          highlightId={highlight}
          onTotal={editor.setTotal}
          onLot={editor.setLotQty}
          onRemove={editor.removeDrug}
          emptyContent={
            <ExcelEmptyBlock open={excel.open} busy={excel.busy} onTemplate={downloadDpTemplate} hint='hoặc thêm hàng bằng ô tìm kiếm (F3)' />
          }
        />
      </section>
      <DocCollapsiblePanel storageKey='disposal-panel-collapsed'>
        <DisposalSidePanel
          doc={doc}
          editor={editor}
          branchId={branchId}
          readOnly={readOnly}
          actions={
            <DisposalEditorActions
              doc={doc}
              editor={editor}
              branchId={branchId}
              canCreate={mayCreate}
              canComplete={mayComplete}
              allowNextLeave={leaveAfterSave}
            />
          }
        />
      </DocCollapsiblePanel>
    </div>
  )
}
