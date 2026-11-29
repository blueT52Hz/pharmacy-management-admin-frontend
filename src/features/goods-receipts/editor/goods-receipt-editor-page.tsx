import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { useGoodsReceipt } from '@/api/hooks/use-goods-receipts'
import { useCan } from '@/hooks/use-can'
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
import { DocDrugPicker, DocDrugPickerButton, type DocDrugPickerProps } from '@/components/stock-doc/doc-drug-picker'
import { DocExcelMenu } from '@/components/stock-doc/doc-excel-import-ui'
import { useDocDraft } from '@/components/stock-doc/use-doc-draft'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { itemQty, itemsFromDoc } from './goods-receipt-draft'
import { GoodsReceiptEditorActions } from './goods-receipt-editor-actions'
import { GoodsReceiptEditorTable } from './goods-receipt-editor-table'
import { GoodsReceiptSidePanel } from './goods-receipt-side-panel'
import { downloadGrTemplate, useGoodsReceiptExcelImport } from './use-goods-receipt-excel-import'
import { useGoodsReceiptEditor } from './use-goods-receipt-editor'

/** Danh sách chọn hàng: Nhóm hàng, NSX, Sắp hết hàng; cột giá nhập cuối (như gợi ý ô tìm). */
const PICKER: Pick<DocDrugPickerProps, 'filters' | 'costColumn'> = {
  filters: { category: true, manufacturer: true, lowStock: true },
  costColumn: { label: 'Giá nhập cuối', of: (d) => d.lastPurchaseCost },
}

/** /goods-receipts/new (?copyFrom, ?drugIds) và /goods-receipts/$id. */
export function GoodsReceiptEditorPage({ id, copyFrom, drugIds }: { id?: string; copyFrom?: string; drugIds?: string }) {
  const { data: doc, isLoading, isError } = useGoodsReceipt(id)
  const { data: source } = useGoodsReceipt(id ? undefined : copyFrom)
  return (
    <>
      <Header fixed>
        <span className='me-auto' />
        <ThemeSwitch />
        <ProfileDropdown />
      </Header>
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        {id && isLoading ? <Skeleton className='h-full w-full' />
          : id && (isError || !doc) ? (
            <div className='m-auto text-center'>
              <p className='font-medium'>Không tìm thấy phiếu nhập hàng</p>
              <Button variant='link' asChild><Link to='/goods-receipts'>Về danh sách</Link></Button>
            </div>
          ) : <EditorBody doc={doc} copySource={source} copyFrom={copyFrom} drugIds={drugIds} />}
      </Main>
    </>
  )
}

function EditorBody({ doc, copySource, copyFrom, drugIds }: { doc: GoodsReceiptWithLines | undefined; copySource: GoodsReceiptWithLines | undefined; copyFrom?: string; drugIds?: string }) {
  const navigate = useNavigate()
  const me = useAuthStore((s) => s.auth.user)
  const canWrite = useCan('goods-receipt:create')
  const selectedBranch = useBranchStore((s) => s.selectedBranchId)
  // Phiếu mới GHIM chi nhánh lúc mở trang (như Xuất huỷ).
  const [pinnedBranch, setPinnedBranch] = useState(selectedBranch)
  useEffect(() => { if (!pinnedBranch && selectedBranch) setPinnedBranch(selectedBranch) }, [pinnedBranch, selectedBranch])
  const branchId = doc?.branchId ?? pinnedBranch
  const readOnly = (doc ? doc.status !== 'draft' : false) || !canWrite
  const editor = useGoodsReceiptEditor(doc, branchId, me?.id ?? '')
  const { allowNextLeave, dialog: leaveDialog } = useLeaveGuard(
    editor.dirty && !readOnly,
    'Phiếu nhập hàng có thay đổi chưa lưu. Nếu rời trang, các thay đổi này sẽ bị bỏ.',
    // Gọi lúc bấm "Tải lại" (sau render) nên dùng `draft` khai báo bên dưới được.
    () => draft.clear()
  )
  // Điền sẵn chỉ một lần; nhận bản nháp cũng tính là đã điền (nháp thắng ?copyFrom / ?drugIds).
  const prefilled = useRef(false)
  const draft = useDocDraft({
    key: me && branchId && canWrite ? `${me.id}:goods-receipt:${doc?.id ?? 'new'}:${branchId}` : null,
    disabled: !!doc && doc.status !== 'draft',
    dirty: editor.localDirty && !readOnly,
    snapshot: editor.draftSnapshot,
    restore: (s) => {
      prefilled.current = true
      editor.restoreDraft(s)
    },
    // Phiếu đã được sửa trên server sau lần ghi nháp cuối → nháp lỗi thời, bỏ.
    isStale: (savedAt) => !!doc?.updatedAt && doc.updatedAt > savedAt,
  })
  /** Lưu/hoàn thành/huỷ xong, sắp điều hướng: bỏ nháp + cho qua chặn rời trang. */
  const leaveAfterSave = () => {
    draft.clear()
    allowNextLeave()
  }
  const excel = useGoodsReceiptExcelImport(editor)
  const [highlight, setHighlight] = useState<string | null>(null)

  useEffect(() => {
    if (!doc && pinnedBranch && selectedBranch && selectedBranch !== pinnedBranch) navigate({ to: '/goods-receipts' })
  }, [doc, pinnedBranch, selectedBranch, navigate])

  // Phiếu vừa bị hoàn thành/huỷ ở nơi khác: bỏ số chưa lưu để hiện đúng server.
  const { dirty, resetLocal } = editor
  useEffect(() => { if (doc && doc.status !== 'draft' && dirty) resetLocal() }, [doc, dirty, resetLocal])

  // Điền sẵn một lần khi danh mục đã tải: ?drugIds (nút "Nhập hàng" ở Hàng hóa) hoặc ?copyFrom (Sao chép).
  // Chờ người dùng trả lời hộp "Mở bản nháp?" trước.
  useEffect(() => {
    if (doc || prefilled.current || draft.pending || !editor.loaded || (copyFrom && !copySource)) return
    if (copySource) {
      prefilled.current = true
      // Giữ nguyên ĐVT/đơn giá/giảm giá của phiếu nguồn; lô không sao chép (nhập lại trên màn hình).
      let missing = 0
      const drafts = itemsFromDoc(copySource).flatMap((it) => {
        if (editor.drugOf(it.drugId)?.status !== 'active') { missing++; return [] }
        return [{ drugId: it.drugId, unitId: it.unitId, unitCost: it.unitCost, discount: it.discount, qty: itemQty(it), lots: [] }]
      })
      editor.appendItems(drafts)
      editor.setHeader({
        supplierId: copySource.supplierId, note: copySource.note ?? '', itemNotes: copySource.itemNotes ?? {},
        discountType: copySource.discountType, discountValue: copySource.discountValue,
        vatAmount: copySource.vatAmount ?? 0,
        expenses: copySource.expenses.map(({ amount: _a, ...e }) => e),
      })
      if (missing) toast.warning(`${missing} hàng của phiếu ${copySource.code} đã ngừng kinh doanh, đã bỏ qua`)
    } else if (drugIds && !copyFrom) {
      prefilled.current = true
      const missing = drugIds.split(',').filter(Boolean).reverse().filter((drugId) => editor.addDrug(drugId) === 'missing')
      if (missing.length) toast.error('Không tìm thấy hàng hóa để nhập')
    }
  }, [doc, copySource, copyFrom, drugIds, editor, draft.pending])

  const focusDrug = (drugId: string) => {
    setHighlight(drugId)
    setTimeout(() => setHighlight((h) => (h === drugId ? null : h)), 1500)
    setTimeout(() => document.getElementById(`gr-drug-${drugId}`)?.scrollIntoView({ block: 'center' }), 30)
  }
  const pick = (d: PickedDrug) => {
    const r = editor.addDrug(d.id)
    if (r === 'missing') toast.error(`${d.name} không còn kinh doanh`)
    else focusDrug(d.id)
  }
  // Thêm mọi hàng đang KD của nhóm chưa có trên lưới (SL 1, giá nhập cuối); đảo ngược vì addDrug chèn lên đầu → giữ thứ tự danh mục.
  const pickGroups = (categoryIds: string[]) => {
    const fresh = editor.newDrugsInCategories(categoryIds)
    if (fresh.length === 0) { toast.info('Không có hàng mới để thêm'); return }
    for (const d of [...fresh].reverse()) editor.addDrug(d.id)
    toast.success(`Đã thêm ${fresh.length} hàng từ ${categoryIds.length} nhóm`)
  }
  // Danh sách chọn: cùng đường thêm của ô tìm; đảo ngược vì addDrug chèn lên đầu → giữ thứ tự đã tích.
  const pickMany = (ds: PickedDrug[]) => { for (const d of [...ds].reverse()) pick(d) }
  const addedIds = editor.items.map((i) => i.drugId)
  const title = doc ? `Phiếu nhập ${doc.code}` : 'Nhập hàng'
  const totalQty = editor.items.reduce((s, i) => s + itemQty(i), 0)

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3 lg:flex-row'>
      {excel.element}
      {leaveDialog}
      {draft.dialog}
      <section className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
        <div data-tour='goods-receipt-editor-toolbar' className='flex flex-wrap items-center gap-2'>
          <Button variant='ghost' size='icon' aria-label='Về danh sách phiếu nhập' onClick={() => navigate({ to: '/goods-receipts' })}>
            <ArrowLeft className='size-5' />
          </Button>
          <h2 data-tour='goods-receipt-editor-title' className='me-2 text-xl font-bold tracking-tight'>{title}</h2>
          {!readOnly && (
            <>
              <DocDrugSearch branchId={branchId} onPick={pick} showCost onPickGroups={pickGroups} />
              {editor.items.length > 0 && <DocDrugPickerButton branchId={branchId} addedIds={addedIds} onAdd={pickMany} {...PICKER} />}
              <DocExcelMenu open={excel.open} busy={excel.busy} onTemplate={downloadGrTemplate} />
            </>
          )}
          <span className='text-muted-foreground ms-auto text-sm'>Tổng SL: {totalQty.toLocaleString('vi-VN')}</span>
        </div>
        {!readOnly && editor.items.length === 0
          ? <DocDrugPicker className='flex-1' branchId={branchId} addedIds={addedIds} onAdd={pickMany} {...PICKER} />
          : <GoodsReceiptEditorTable editor={editor} branchId={branchId} readOnly={readOnly} highlightId={highlight} />}
      </section>
      <DocCollapsiblePanel storageKey='goods-receipt-panel-collapsed'>
        <GoodsReceiptSidePanel doc={doc} editor={editor} branchId={branchId} readOnly={readOnly}
          actions={<GoodsReceiptEditorActions doc={doc} editor={editor} branchId={branchId} canWrite={canWrite}
            allowNextLeave={leaveAfterSave} onHighlight={focusDrug} />} />
      </DocCollapsiblePanel>
    </div>
  )
}
