import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import { useStockCount } from '@/api/hooks/use-stock-counts'
import { useSession } from '@/hooks/use-can'
import { canCompleteCount, canCount } from '@/lib/stock-count-permissions'
import { useAuthStore } from '@/stores/auth-store'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { CountCategoryAddPopover } from './count-category-add-popover'
import { CountDrugSearch, type PickedDrug } from './count-drug-search'
import { CountExcelButton, CountExcelEmptyBlock, useCountExcelImport } from './count-excel-import'
import { CountEditorActions } from './count-editor-actions'
import { completionBlockers, groupByDrug, tabCounts, type CountTab } from './count-editor-groups'
import { CountEditorSidePanel } from './count-editor-side-panel'
import { CountEditorTable } from './count-editor-table'
import { CountEditorTabs } from './count-editor-tabs'
import { useLeaveGuard } from './use-leave-guard'
import { useStockCountEditor } from './use-stock-count-editor'

const PANEL_KEY = 'stock-count-panel-collapsed'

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
  const { allowNextLeave, dialog: leaveDialog } = useLeaveGuard(editor.dirty)
  const excel = useCountExcelImport(editor)
  const [tab, setTab] = useState<CountTab>('all')
  const [panelCollapsed, setPanelCollapsed] = useState(() => {
    try { return localStorage.getItem(PANEL_KEY) === '1' } catch { return false }
  })
  const togglePanel = () => {
    const next = !panelCollapsed
    setPanelCollapsed(next)
    try { localStorage.setItem(PANEL_KEY, next ? '1' : '0') } catch { /* chỉ là tiện ích */ }
  }
  const [highlight, setHighlight] = useState<string | null>(null)

  const mayCount = !!session && !!branchId && canCount(session, { branchId })
  const mayComplete = !!session && !!branchId && canCompleteCount(session, { branchId })
  const readOnly = (count ? count.status !== 'draft' : false) || !mayCount

  // Phiếu mới: đổi chi nhánh → về danh sách (có hỏi nếu dirty). Bấm "ở lại" thì phiếu vẫn
  // thuộc chi nhánh đã ghim — lưu vẫn vào chi nhánh đó, không lẫn sang chi nhánh mới.
  useEffect(() => {
    if (!count && pinnedBranch && selectedBranch && selectedBranch !== pinnedBranch) {
      navigate({ to: '/stock-counts' })
    }
  }, [count, pinnedBranch, selectedBranch, navigate])

  // Phiếu vừa bị người khác hủy/cân bằng (INVALID_STATUS → tải lại): bỏ số chưa lưu,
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
        const input = row?.parentElement?.querySelector<HTMLInputElement>(`#count-drug-${drugId} ~ tr input[data-lot-input]`)
        input?.focus()
      }
    }, 30)
  }

  // Thuốc mới: con trỏ ở lại ô tìm để quét/gõ tiếp (KiotViet). Thuốc đã có: nhảy tới ô đếm.
  const pick = (d: PickedDrug) => {
    if (editor.hasDrug(d.id)) return focusDrug(d.id, true)
    const r = editor.addDrugs([d.id])
    if (r.noStock.length) toast.error(`${d.name} không còn lô tồn ở chi nhánh`)
    else focusDrug(d.id, false)
  }

  const addMany = (ids: string[]) => {
    const r = editor.addDrugs(ids)
    if (r.added) toast.success(`Đã thêm ${r.added} hàng vào phiếu`)
    else toast.info('Các hàng đã chọn đã có trong phiếu')
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 lg:flex-row'>
      {excel.element}
      {leaveDialog}
      <section className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
        <div className='flex flex-wrap items-center gap-2'>
          <Button variant='ghost' size='icon' aria-label='Về danh sách phiếu kiểm kho' onClick={() => navigate({ to: '/stock-counts' })}>
            <ArrowLeft className='size-5' />
          </Button>
          <h2 className='me-2 text-xl font-bold tracking-tight'>Kiểm kho</h2>
          {!readOnly && (
            <>
              <CountDrugSearch branchId={branchId} onPick={pick} />
              <CountCategoryAddPopover branchId={branchId} onAdd={addMany} />
              {editor.lines.length > 0 && <CountExcelButton open={excel.open} busy={excel.busy} />}
            </>
          )}
        </div>
        <CountEditorTabs value={tab} counts={counts} onChange={setTab} />
        <CountEditorTable
          groups={shown}
          readOnly={readOnly}
          highlightId={highlight}
          onLotChange={editor.setLot}
          onRemove={editor.removeDrug}
          /* Chỉ khi phiếu thật sự trống — tab Lệch/Khớp trống thì hiện thông báo thường. */
          emptyContent={editor.lines.length === 0 ? <CountExcelEmptyBlock open={excel.open} busy={excel.busy} /> : undefined}
        />
      </section>
      {/* Nút tròn ở mép panel phải (KiotViet): thu gọn để bảng giãn hết chiều ngang. */}
      <div className={cn('relative flex min-h-0 lg:shrink-0', panelCollapsed && 'lg:w-0')}>
        <Button
          variant='outline'
          size='icon'
          className='absolute top-1/2 -left-4 z-20 hidden size-8 -translate-y-1/2 rounded-full shadow-sm lg:flex'
          aria-label={panelCollapsed ? 'Mở thông tin phiếu' : 'Thu gọn thông tin phiếu'}
          title={panelCollapsed ? 'Mở thông tin phiếu' : 'Thu gọn thông tin phiếu'}
          onClick={togglePanel}
        >
          {panelCollapsed ? <ChevronLeft className='size-5' /> : <ChevronRight className='size-5' />}
        </Button>
        <div className={cn('flex min-h-0 w-full', panelCollapsed && 'lg:hidden')}>
      <CountEditorSidePanel
        count={count}
        editor={editor}
        readOnly={readOnly}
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
            allowNextLeave={allowNextLeave}
          />
        }
      />
        </div>
      </div>
    </div>
  )
}
