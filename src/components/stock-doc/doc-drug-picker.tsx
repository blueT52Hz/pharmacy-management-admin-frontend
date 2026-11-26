import { useMemo, useState, type ReactNode } from 'react'
import { ListChecks } from 'lucide-react'
import type { DrugListItem } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import { useLocations } from '@/api/hooks/use-locations'
import { useUnits } from '@/api/hooks/use-units'
import { isRealDomain } from '@/api/real-domains'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { PickedDrug } from './doc-drug-search'
import { categoryScopeOf, pickerTotalHint, restrictDrugsToIds, type PickerFilterConfig, type PickerFilterState } from './doc-drug-picker-filter'
import { DocDrugPickerView, type PickerAddSource } from './doc-drug-picker-view'

/**
 * Danh sách đọc một lần tối đa 1000 hàng (như danh mục của các editor phiếu kho) rồi lọc/phân trang ở client;
 * từ khoá lọc ở `/drugs` (cùng cách khớp với ô tìm F3). Chế độ BE `/drugs` vẫn là handler mock trên danh mục BE
 * đã nạp qua cầu nối; tồn đọc thẳng BE qua `useLiveStockByDrug`.
 */
const MAX_ROWS = 1000

/** NCC: chế độ BE lấy liên kết hàng–NCC từ lô BE (cầu nối kho) — cần phiếu nhập + NCC thật (như lọc ở Hàng hoá). */
const supplierFilterSupported = () =>
  !isRealDomain('product') || (isRealDomain('goods-receipt') && isRealDomain('supplier'))

export type DocDrugPickerProps = {
  branchId: string | null
  /** Hàng đã có trên phiếu → "Đã thêm". */
  addedIds: Iterable<string>
  onAdd: (drugs: PickedDrug[], source: PickerAddSource) => void
  filters?: PickerFilterConfig
  defaultFilters?: Partial<PickerFilterState>
  /** Lô dùng được của phiếu: "Chỉ hàng còn tồn" lọc theo tập này. */
  inStockIds?: Iterable<string>
  /** HSD gần nhất của lô còn tồn (Xuất huỷ). */
  expiryOf?: (drugId: string) => string | undefined
  expiryColumn?: boolean
  costColumn?: { label: string; of: (d: DrugListItem) => number | undefined }
  /** Lọc "hàng đã nhập từ NCC" (Trả hàng nhập). Không truyền / chưa chọn NCC → ẩn. */
  supplier?: { id: string; name: string } | null
  /** Có truyền → chỉ liệt kê hàng có id trong tập (Kiểm kho: hàng có ≥1 lô ở chi nhánh). Không truyền = như cũ. */
  restrictToIds?: Iterable<string>
  className?: string
  bodyClassName?: string
  footerExtra?: ReactNode
}

/** Danh sách chọn hàng gắn dữ liệu (hook có sẵn) — dùng inline khi phiếu trống. */
export function DocDrugPicker(p: DocDrugPickerProps) {
  const [text, setText] = useState('')
  const q = useDebouncedValue(text.trim(), 200)
  const [supplierOnly, setSupplierOnly] = useState(true)
  const supplierOn = !!p.supplier && supplierFilterSupported()
  const { data, isFetching } = useDrugs({
    ...(q ? { q } : {}),
    statuses: ['active'],
    ...(supplierOn && supplierOnly ? { supplierIds: [p.supplier!.id] } : {}),
    branchId: p.branchId ?? undefined,
    page: 1,
    pageSize: MAX_ROWS,
  })
  const restrictKey = p.restrictToIds ? [...p.restrictToIds].join(',') : null
  const drugs = useMemo(
    () => restrictDrugsToIds(data?.items ?? [], restrictKey === null ? undefined : new Set(restrictKey ? restrictKey.split(',') : [])),
    [data, restrictKey]
  )
  const { data: live } = useLiveStockByDrug(p.branchId)
  const { data: cats = [] } = useDrugCategories()
  const { data: locations = [] } = useLocations()
  const { data: units = [] } = useUnits()
  const unitNames = useMemo(() => new Map(units.map((u) => [u.id, u.name])), [units])

  const addedKey = [...p.addedIds].join(',')
  const stockKey = p.inStockIds ? [...p.inStockIds].join(',') : null
  const ctx = useMemo(() => ({
    onHand: live?.onHand ?? new Map<string, number>(),
    addedIds: new Set(addedKey ? addedKey.split(',') : []),
    inStockIds: stockKey === null ? undefined : new Set(stockKey ? stockKey.split(',') : []),
    expiryOf: p.expiryOf,
    categoryScope: categoryScopeOf(cats),
  }), [live, addedKey, stockKey, p.expiryOf, cats])
  const byId = useMemo(() => new Map(drugs.map((d) => [d.id, d])), [drugs])
  const costColumn = p.costColumn
    ? { label: p.costColumn.label, of: (d: { id: string }) => { const full = byId.get(d.id); return full ? p.costColumn!.of(full) : undefined } }
    : undefined

  return (
    <DocDrugPickerView
      drugs={drugs}
      totalAvailable={pickerTotalHint(data, restrictKey !== null)}
      loading={isFetching}
      search={text}
      onSearchChange={setText}
      filters={p.filters}
      defaultFilters={p.defaultFilters}
      supplier={supplierOn ? { label: `Hàng nhập từ ${p.supplier!.name}`, checked: supplierOnly, onChange: setSupplierOnly } : undefined}
      categories={cats}
      locations={locations}
      unitName={(id) => unitNames.get(id) ?? ''}
      costColumn={costColumn}
      expiryColumn={p.expiryColumn}
      ctx={ctx}
      onAdd={p.onAdd}
      className={p.className}
      bodyClassName={p.bodyClassName}
      footerExtra={p.footerExtra}
    />
  )
}

/** Nút "Chọn từ danh sách" cạnh ô tìm khi phiếu đã có hàng — mở cùng danh sách trong dialog. */
export function DocDrugPickerButton(p: Omit<DocDrugPickerProps, 'className' | 'bodyClassName' | 'footerExtra'>) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant='outline' onClick={() => setOpen(true)}>
        <ListChecks className='size-4' />
        Chọn từ danh sách
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='sm:max-w-5xl'>
          <DialogHeader className='text-start'>
            <DialogTitle>Chọn hàng từ danh sách</DialogTitle>
            <DialogDescription>Tích chọn rồi bấm "Thêm", hoặc bấm đúp (Enter) một dòng để thêm ngay.</DialogDescription>
          </DialogHeader>
          {open && (
            <DocDrugPicker
              {...p}
              bodyClassName='h-[min(28rem,55dvh)] flex-none'
              footerExtra={<Button variant='outline' size='sm' onClick={() => setOpen(false)}>Huỷ</Button>}
              onAdd={(drugs, source) => {
                p.onAdd(drugs, source)
                if (source === 'selection') setOpen(false)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
