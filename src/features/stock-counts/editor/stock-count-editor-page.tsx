import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import { useStockCount } from '@/api/hooks/use-stock-counts'
import { useSession } from '@/hooks/use-can'
import { canCompleteCount, canCount } from '@/lib/stock-count-permissions'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { DocCollapsiblePanel } from '@/components/stock-doc/doc-collapsible-panel'
import { DocDrugPickerButton, type DocDrugPickerProps } from '@/components/stock-doc/doc-drug-picker'
import { lotDrugIdsOf } from '@/components/stock-doc/doc-drug-picker-filter'
import { DocDrugSearch, type PickedDrug } from '@/components/stock-doc/doc-drug-search'
import { ExcelButton, ExcelEmptyBlock } from '@/components/stock-doc/doc-excel-import-ui'
import { useDocDraft } from '@/components/stock-doc/use-doc-draft'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { CountCategoryAddPopover } from './count-category-add-popover'
import { downloadCountExcelTemplate, useCountExcelImport } from './count-excel-import'
import { CountEditorActions } from './count-editor-actions'
import { completionBlockers, groupByDrug, tabCounts, type CountTab } from './count-editor-groups'
import { CountEditorSidePanel } from './count-editor-side-panel'
import { CountEditorTable } from './count-editor-table'
import { CountEditorTabs } from './count-editor-tabs'
import { useStockCountEditor } from './use-stock-count-editor'

/** Danh sách chọn hàng: Nhóm hàng, Vị trí, Chưa có trên phiếu. */
const PICKER: Pick<DocDrugPickerProps, 'filters'> = { filters: { category: true, location: true, notAdded: true } }

/** /stock-counts/new (id undefined) và /stock-counts/$id. */
export function StockCountEditorPage({ id }: { id?: string }) {
  const { data: count, isLoading, isError } = useStockCount(id)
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
        ) : id && (isError || !count) ? (
          <div className='m-auto text-center'>
            <p className='font-medium'>Không tìm thấy phiếu kiểm kho</p>
            <Button variant='link' asChild><Link to='/stock-counts'>Về danh sách</Link></Button>
          </div>
        ) : (
          <StockCountEditor count={count} />
        )}
      </Main>
    </>
  )
}

function StockCountEditor({ count }: { count: StockCountDetail | undefined }) {
  const navigate = useNavigate()
  const session = useSession()
  const me = useAuthStore((s) => s.auth.user)
  const selectedBranch = useBranchStore((s) => s.selectedBranchId)
  // Phiếu mới GHIM chi nhánh lúc mở trang (chi nhánh có thể nạp trễ: null → giá trị).
  // Đổi chi nhánh giữa chừng không được làm dòng của chi nhánh cũ lưu sang chi nhánh mới.
  const [pinnedBranch, setPinnedBranch] = useState(selectedBranch)
  useEffect(() => {
    if (!pinnedBranch && selectedBranch) setPinnedBranch(selectedBranch)
  }, [pinnedBranch, selectedBranch])
  // Phiếu đã lưu luôn thuộc chi nhánh của nó.
  const branchId = count?.branchId ?? pinnedBranch
  const editor = useStockCountEditor(count, branchId)
  const { allowNextLeave, dialog: leaveDialog } = useLeaveGuard(
    editor.dirty,
    'Phiếu kiểm kho có thay đổi chưa lưu. Nếu rời trang, các thay đổi này sẽ bị bỏ.',
    // Gọi lúc bấm "Tải lại" (sau render) nên dùng `draft` khai báo bên dưới được.
    () => draft.clear()
  )
  const excel = useCountExcelImport(editor)
  const [tab, setTab] = useState<CountTab>('all')
  const [highlight, setHighlight] = useState<string | null>(null)

  const mayCount = !!session && !!branchId && canCount(session, { branchId })
  const mayComplete = !!session && !!branchId && canCompleteCount(session, { branchId })
  const readOnly = (count ? count.status !== 'draft' : false) || !mayCount
  // R6: BE không có PUT → nháp đã lưu chỉ đọc (khoá trường, vẫn có nút Hoàn thành/Huỷ).
  const fieldsLocked = readOnly
  const draft = useDocDraft({
    key: me && branchId && mayCount ? `${me.id}:stock-count:${count?.id ?? 'new'}:${branchId}` : null,
    disabled: !!count && count.status !== 'draft',
    dirty: editor.dirty && !readOnly,
    snapshot: editor.draftSnapshot,
    restore: editor.restoreDraft,
  })
  /** Lưu/hoàn thành/huỷ xong, sắp điều hướng: bỏ nháp + cho qua chặn rời trang. */
  const leaveAfterSave = () => {
    draft.clear()
    allowNextLeave()
  }

  // Phiếu mới: đổi chi nhánh → về danh sách (có hỏi nếu dirty). Bấm "ở lại" thì phiếu vẫn
  // thuộc chi nhánh đã ghim — lưu vẫn vào chi nhánh đó, không lẫn sang chi nhánh mới.
  useEffect(() => {
    if (!count && pinnedBranch && selectedBranch && selectedBranch !== pinnedBranch) {
      navigate({ to: '/stock-counts' })
    }
  }, [count, pinnedBranch, selectedBranch, navigate])

  // Phiếu vừa bị người khác huỷ/cân bằng (INVALID_STATUS → tải lại): bỏ số chưa lưu,
  // trang chỉ xem phải hiện đúng số trên server và không còn hỏi khi rời trang.
  const { dirty, resetLocal } = editor
  useEffect(() => {
    if (count && count.status !== 'draft' && dirty) resetLocal()
  }, [count, dirty, resetLocal])

  const groups = groupByDrug(editor.lines, editor.draftOf)
  const counts = tabCounts(groups)
  const shown = tab === 'all' ? groups : groups.filter((g) => g.state === tab)
  const totalCounted = groups.reduce((s, g) => s + (g.counted ?? 0), 0)

  /** Cuộn tới + nháy dòng thuốc; focusInput: đặt con trỏ vào ô đếm lô đầu. */
  const focusDrug = (drugId: string, focusInput: boolean) => {
    setTab('all')
    setHighlight(drugId)
    setTimeout(() => setHighlight((h) => (h === drugId ? null : h)), 1500)
    // Chờ React vẽ dòng vừa thêm / tab vừa đổi.
    setTimeout(() => {
      const row = document.getElementById(`count-drug-${drugId}`)
      row?.scrollIntoView({ block: 'center' })
      if (focusInput) {
        const input = row?.parentElement?.querySelector<HTMLInputElement>(`#count-drug-${drugId} ~ tr input[data-qty-input]`)
        input?.focus()
      }
    }, 30)
  }

  // Thuốc mới: con trỏ ở lại ô tìm để quét/gõ tiếp (KiotViet). Thuốc đã có: nhảy tới ô đếm.
  const pick = (d: PickedDrug) => {
    if (editor.hasDrug(d.id)) return focusDrug(d.id, true)
    const r = editor.addDrugs([d.id])
    if (r.noStock.length) toast.error(`${d.name} chưa có lô nào ở chi nhánh`)
    else focusDrug(d.id, false)
  }

  const addMany = (ids: string[]) => {
    const r = editor.addDrugs(ids)
    if (r.added) toast.success(`Đã thêm ${r.added} hàng vào phiếu`)
    else toast.info('Các hàng đã chọn đã có trong phiếu')
  }
  // Danh sách chọn: cùng `addDrugs` của ô tìm/nhóm hàng, gọi một lần cho cả nhóm; báo riêng hàng chưa có lô.
  const pickMany = (ds: PickedDrug[]) => {
    if (ds.length === 1) return pick(ds[0])
    const r = editor.addDrugs(ds.map((d) => d.id))
    const miss = ds.filter((d) => r.noStock.includes(d.id))
    if (r.added) toast.success(`Đã thêm ${r.added} hàng vào phiếu`)
    if (miss.length) toast.error(`${miss.map((d) => d.name).join(', ')} chưa có lô nào ở chi nhánh`)
  }
  // Chỉ hàng có ít nhất 1 lô ở chi nhánh (kể cả tồn 0); đang tải lô → rỗng (không nháy cả danh mục).
  const lotDrugIds = useMemo(() => lotDrugIdsOf(editor.stockRows), [editor.stockRows])
  const pickerProps = { branchId, addedIds: editor.lines.map((l) => l.drugId), onAdd: pickMany, restrictToIds: lotDrugIds, ...PICKER }

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 lg:flex-row'>
      {excel.element}
      {leaveDialog}
      {draft.dialog}
      <section className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
        <div data-tour='stock-count-editor-toolbar' className='flex flex-wrap items-center gap-2'>
          <Button variant='ghost' size='icon' aria-label='Về danh sách phiếu kiểm kho' onClick={() => navigate({ to: '/stock-counts' })}>
            <ArrowLeft className='size-5' />
          </Button>
          <h2 data-tour='stock-count-editor-header' className='me-2 text-xl font-bold tracking-tight'>Kiểm kho</h2>
          {!fieldsLocked && (
            <>
              <DocDrugSearch branchId={branchId} onPick={pick} restrictToIds={lotDrugIds} />
              <CountCategoryAddPopover branchId={branchId} onAdd={addMany} />
              <DocDrugPickerButton {...pickerProps} />
              {editor.lines.length > 0 && <ExcelButton open={excel.open} busy={excel.busy} />}
            </>
          )}
        </div>
        <CountEditorTabs value={tab} counts={counts} onChange={setTab} />
        <CountEditorTable
          groups={shown}
          readOnly={fieldsLocked}
          highlightId={highlight}
          onLotChange={editor.setLot}
          onRemove={editor.removeDrug}
          /* Chỉ khi phiếu thật sự trống — tab Lệch/Khớp trống thì hiện thông báo thường. */
          emptyContent={
            editor.lines.length === 0 ? (
              <ExcelEmptyBlock
                open={excel.open}
                busy={excel.busy}
                onTemplate={downloadCountExcelTemplate}
                hint='hoặc thêm hàng bằng ô tìm kiếm (F3) / nút Chọn nhóm hàng'
              />
            ) : undefined
          }
        />
      </section>
      <DocCollapsiblePanel storageKey='stock-count-panel-collapsed'>
      <CountEditorSidePanel
        count={count}
        editor={editor}
        readOnly={fieldsLocked}
        showActions={!readOnly}
        creatorName={count?.createdByName ?? me?.fullName ?? '—'}
        totalCounted={totalCounted}
        countedOf={(drugId) => groups.find((g) => g.drugId === drugId)?.counted}
        onPickRecent={(r) => focusDrug(r.drugId, true)}
        actions={
          <CountEditorActions
            count={count}
            editor={editor}
            branchId={branchId}
            canCount={mayCount}
            canComplete={mayComplete}
            blockers={completionBlockers(groups)}
            allowNextLeave={leaveAfterSave}
          />
        }
      />
      </DocCollapsiblePanel>
    </div>
  )
}
