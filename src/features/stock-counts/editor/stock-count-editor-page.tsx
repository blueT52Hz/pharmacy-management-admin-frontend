import { useEffect, useRef, useState } from 'react'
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
import { CountCategoryAddPopover } from './count-category-add-popover'
import { CountDrugSearch, type PickedDrug } from './count-drug-search'
import { CountEditorActions } from './count-editor-actions'
import { completionBlockers, groupByDrug, tabCounts, type CountTab } from './count-editor-groups'
import { CountEditorSidePanel } from './count-editor-side-panel'
import { CountEditorTable } from './count-editor-table'
import { CountEditorTabs } from './count-editor-tabs'
import { useLeaveGuard } from './use-leave-guard'
import { useStockCountEditor } from './use-stock-count-editor'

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
  // Phiếu đã lưu luôn thuộc chi nhánh của nó; phiếu mới theo chi nhánh đang chọn.
  const branchId = count?.branchId ?? selectedBranch
  const editor = useStockCountEditor(count, branchId)
  const { allowNextLeave } = useLeaveGuard(editor.dirty)
  const [tab, setTab] = useState<CountTab>('all')
  const [highlight, setHighlight] = useState<string | null>(null)

  const mayCount = !!session && !!branchId && canCount(session, { branchId })
  const mayComplete = !!session && !!branchId && canCompleteCount(session, { branchId })
  const readOnly = (count ? count.status !== 'draft' : false) || !mayCount

  // Phiếu mới: đổi chi nhánh → dòng của chi nhánh cũ không còn đúng → về danh sách (có hỏi nếu dirty).
  // (Lúc tải trang chi nhánh có thể đi từ null → giá trị: không tính là đổi.)
  const prevBranch = useRef(selectedBranch)
  useEffect(() => {
    const prev = prevBranch.current
    prevBranch.current = selectedBranch
    if (!count && prev && selectedBranch && prev !== selectedBranch) navigate({ to: '/stock-counts' })
  }, [count, selectedBranch, navigate])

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
        />
      </section>
      <CountEditorSidePanel
        count={count}
        editor={editor}
        readOnly={readOnly}
        creatorName={count?.createdByName ?? me?.fullName ?? '—'}
        totalCounted={totalCounted}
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
  )
}
