import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import type { InternalUseDetail } from '@/api/contract'
import { useInternalUse } from '@/api/hooks/use-internal-uses'
import { useSession } from '@/hooks/use-can'
import { canCompleteInternalUse, canCreateInternalUse } from '@/lib/internal-use-permissions'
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
import { InternalUseEditorActions } from './internal-use-editor-actions'
import { InternalUseEditorTable } from './internal-use-editor-table'
import { InternalUseSidePanel } from './internal-use-side-panel'
import { downloadIuTemplate, useInternalUseExcelImport } from './use-internal-use-excel-import'
import { useInternalUseEditor } from './use-internal-use-editor'

/** Danh sách chọn hàng: Nhóm hàng, chỉ hàng còn tồn (bật sẵn). */
const PICKER: Pick<DocDrugPickerProps, 'filters' | 'defaultFilters'> = {
  filters: { category: true, inStock: true },
  defaultFilters: { inStock: true },
}

/** /internal-uses/new (id undefined, có thể ?copyFrom=) và /internal-uses/$id. */
export function InternalUseEditorPage({ id, copyFrom }: { id?: string; copyFrom?: string }) {
  const { data: doc, isLoading, isError } = useInternalUse(id)
  const { data: source } = useInternalUse(id ? undefined : copyFrom)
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
            <p className='font-medium'>Không tìm thấy phiếu xuất dùng nội bộ</p>
            <Button variant='link' asChild><Link to='/internal-uses'>Về danh sách</Link></Button>
          </div>
        ) : (
          <InternalUseEditorBody doc={doc} copySource={source} />
        )}
      </Main>
    </>
  )
}

function InternalUseEditorBody({ doc, copySource }: { doc: InternalUseDetail | undefined; copySource: InternalUseDetail | undefined }) {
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
  const mayCreate = !!session && !!branchId && canCreateInternalUse(session, { branchId })
  const mayComplete = !!session && !!branchId && canCompleteInternalUse(session, { branchId })
  // BE không có PUT: phiếu nháp đã lưu chỉ đọc (R6) — chỉ còn Hoàn thành / Huỷ.
  const readOnly = (doc ? doc.status !== 'draft' : false) || !mayCreate
  const editor = useInternalUseEditor(doc, branchId, me?.id ?? '', readOnly)
  const { allowNextLeave, dialog: leaveDialog } = useLeaveGuard(
    editor.dirty && !readOnly,
    'Phiếu xuất dùng nội bộ có thay đổi chưa lưu. Nếu rời trang, các thay đổi này sẽ bị bỏ.',
    // Gọi lúc bấm "Tải lại" (sau render) nên dùng `draft` khai báo bên dưới được.
    () => draft.clear()
  )
  const excel = useInternalUseExcelImport(editor)
  const [highlight, setHighlight] = useState<string | null>(null)
  // Sao chép chỉ một lần; nhận bản nháp cũng tính là đã sao chép (nháp thắng ?copyFrom).
  const copied = useRef(false)
  const draft = useDocDraft({
    key: me && branchId && mayCreate ? `${me.id}:internal-use:${doc?.id ?? 'new'}:${branchId}` : null,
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
    if (!doc && pinnedBranch && selectedBranch && selectedBranch !== pinnedBranch) navigate({ to: '/internal-uses' })
  }, [doc, pinnedBranch, selectedBranch, navigate])

  // Phiếu vừa bị người khác hoàn thành / huỷ: bỏ số chưa lưu để trang chỉ xem hiện đúng server.
  const { dirty, resetLocal } = editor
  useEffect(() => {
    if (doc && doc.status !== 'draft' && dirty) resetLocal()
  }, [doc, dirty, resetLocal])

  // Sao chép: khi tồn đã tải, thêm các thuốc của phiếu nguồn với cùng tổng SL (rải FEFO lại theo tồn hiện tại).
  // `editor` là object mới mỗi render — cờ `copied` bảo đảm chỉ chạy một lần.
  useEffect(() => {
    if (doc || !copySource || copied.current || draft.pending || editor.stockRows.length === 0) return
    copied.current = true
    const totals: Record<string, number> = {}
    for (const l of copySource.lines) totals[l.drugId] = (totals[l.drugId] ?? 0) + l.qty
    const r = editor.addDrugs(totals)
    editor.setHeader({
      typeId: copySource.typeId ?? '', receiverId: copySource.receiverId ?? '', note: copySource.note ?? '',
      // BE: giữ lý do của phiếu nguồn (mock không có → giữ mặc định).
      ...(copySource.reason ? { reason: copySource.reason } : {}),
    })
    if (r.noStock.length) toast.warning(`${r.noStock.length} hàng của phiếu ${copySource.code} không còn tồn, đã bỏ qua`)
  }, [doc, copySource, editor, draft.pending])

  /** Cuộn tới + nháy dòng thuốc. */
  const focusDrug = (drugId: string) => {
    setHighlight(drugId)
    setTimeout(() => setHighlight((h) => (h === drugId ? null : h)), 1500)
    // Chờ React vẽ dòng vừa thêm.
    setTimeout(() => document.getElementById(`iu-drug-${drugId}`)?.scrollIntoView({ block: 'center' }), 30)
  }
  // Như KiotViet: chọn thuốc (kể cả đã có) = +1; con trỏ ở lại ô tìm để quét tiếp.
  const pick = (d: PickedDrug) => {
    const r = editor.addDrugs({ [d.id]: 1 })
    if (r.noStock.length) toast.error(`${d.name} không còn lô tồn còn hạn ở chi nhánh`)
    else focusDrug(d.id)
  }
  // Danh sách chọn: cùng `addDrugs` của ô tìm (+1 mỗi hàng) — gọi MỘT lần cho cả nhóm vì addDrugs không cộng dồn qua nhiều lần gọi liền.
  const pickMany = (ds: PickedDrug[]) => {
    const r = editor.addDrugs(Object.fromEntries(ds.map((d) => [d.id, 1])))
    const miss = ds.filter((d) => r.noStock.includes(d.id))
    if (miss.length) toast.error(`${miss.map((d) => d.name).join(', ')} không còn lô tồn còn hạn ở chi nhánh`)
    const first = ds.find((d) => !r.noStock.includes(d.id))
    if (first) focusDrug(first.id)
  }
  // Lô còn hạn (như `usableLots` của phiếu: không xuất lô hết hạn).
  const pickerProps = { branchId, addedIds: editor.groups.map((g) => g.drugId), onAdd: pickMany, inStockIds: stockRowsIndex(editor.stockRows, false).inStockIds, ...PICKER }

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 lg:flex-row'>
      {excel.element}
      {leaveDialog}
      {draft.dialog}
      <section className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
        <div data-tour='internal-uses-editor-header' className='flex flex-wrap items-center gap-2'>
          <Button variant='ghost' size='icon' aria-label='Về danh sách phiếu xuất dùng nội bộ' onClick={() => navigate({ to: '/internal-uses' })}>
            <ArrowLeft className='size-5' />
          </Button>
          <h2 className='me-2 text-xl font-bold tracking-tight'>Xuất dùng nội bộ</h2>
          {!readOnly && (
            <>
              <DocDrugSearch branchId={branchId} onPick={pick} />
              <DocDrugPickerButton {...pickerProps} />
              {editor.groups.length > 0 && <ExcelButton open={excel.open} busy={excel.busy} />}
            </>
          )}
        </div>
        <InternalUseEditorTable
          groups={editor.groups}
          readOnly={readOnly}
          highlightId={highlight}
          onTotal={editor.setTotal}
          onLot={editor.setLotQty}
          onRemove={editor.removeDrug}
          emptyContent={
            <ExcelEmptyBlock open={excel.open} busy={excel.busy} onTemplate={downloadIuTemplate} hint='hoặc thêm hàng bằng ô tìm kiếm (F3)' />
          }
        />
      </section>
      <DocCollapsiblePanel storageKey='internal-use-panel-collapsed'>
        <InternalUseSidePanel
          doc={doc}
          editor={editor}
          branchId={branchId}
          readOnly={readOnly}
          actions={
            <InternalUseEditorActions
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
