import { useMemo, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Loader2, PackageSearch, Plus, Search } from 'lucide-react'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { PickedDrug } from './doc-drug-search'
import {
  EMPTY_PICKER_FILTERS, filterPickerDrugs, isNearExpiry,
  type PickerDrug, type PickerFilterConfig, type PickerFilterContext, type PickerFilterState,
} from './doc-drug-picker-filter'

export const PICKER_PAGE_SIZE = 50
const ALL = '__all'
const HEAD = 'text-muted-foreground h-9 text-xs font-semibold'

export type PickerAddSource = 'selection' | 'double-click'

export type DocDrugPickerViewProps = {
  drugs: PickerDrug[]
  /** Tổng số hàng khớp ở `/drugs` — lớn hơn `drugs.length` thì danh sách bị cắt (hiện gợi ý gõ từ khoá). */
  totalAvailable?: number
  loading?: boolean
  search: string
  onSearchChange: (text: string) => void
  filters?: PickerFilterConfig
  /** Lọc theo NCC (chạy ở `/drugs`) — có thì hiện ô tích. */
  supplier?: { label: string; checked: boolean; onChange: (v: boolean) => void }
  /** Giá trị mặc định của bộ lọc (vd Xuất huỷ bật sẵn "Chỉ hàng còn tồn"). */
  defaultFilters?: Partial<PickerFilterState>
  categories: { id: string; name: string; parentId?: string | null }[]
  locations: { id: string; name: string }[]
  unitName: (unitId: string) => string
  /** Cột giá (Nhập hàng: giá nhập cuối, Trả hàng: giá vốn). */
  costColumn?: { label: string; of: (d: PickerDrug) => number | undefined }
  /** Cột "HSD gần nhất" (Xuất huỷ) — lấy từ `ctx.expiryOf`. */
  expiryColumn?: boolean
  ctx: PickerFilterContext
  onAdd: (drugs: PickedDrug[], source: PickerAddSource) => void
  /** Thêm class cho khung (inline: flex-1 min-h-0; dialog: chiều cao cố định). */
  className?: string
  /** Chiều cao vùng bảng (dialog). Mặc định co giãn theo khung. */
  bodyClassName?: string
  /** Nút phụ bên phải nút "Thêm" (vd "Huỷ" của dialog). */
  footerExtra?: ReactNode
}

/**
 * Danh sách hàng hoá có tìm + lọc + phân trang + ô tích; dùng chung cho 5 phiếu kho (inline khi phiếu trống, trong
 * dialog khi đã có hàng). Hàng đã có trên phiếu: nhãn "Đã thêm", không tích được. Bấm đúp một dòng = thêm ngay.
 */
export function DocDrugPickerView(p: DocDrugPickerViewProps) {
  const cfg = p.filters ?? {}
  const [f, setF] = useState<PickerFilterState>({ ...EMPTY_PICKER_FILTERS, ...p.defaultFilters })
  const [page, setPage] = useState(1)
  // Giữ thứ tự tích (Map giữ thứ tự chèn) — hàng tích trước lên phiếu trước.
  const [picked, setPicked] = useState<Map<string, PickedDrug>>(new Map())

  const patch = (x: Partial<PickerFilterState>) => { setF((s) => ({ ...s, ...x })); setPage(1) }
  const shown = useMemo(() => filterPickerDrugs(p.drugs, f, p.ctx), [p.drugs, f, p.ctx])
  const pages = Math.max(1, Math.ceil(shown.length / PICKER_PAGE_SIZE))
  const cur = Math.min(page, pages)
  const rows = shown.slice((cur - 1) * PICKER_PAGE_SIZE, cur * PICKER_PAGE_SIZE)
  const added = p.ctx.addedIds
  const selectable = rows.filter((d) => !added.has(d.id))
  const allOnPage = selectable.length > 0 && selectable.every((d) => picked.has(d.id))
  // Hàng vừa được thêm từ nơi khác (ô tìm F3) thì không tính là đang chọn.
  const pickedList = [...picked.values()].filter((d) => !added.has(d.id))

  const manufacturers = useMemo(
    () => [...new Set(p.drugs.map((d) => d.manufacturer.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')),
    [p.drugs]
  )
  const categories = p.categories
  const catRows = useMemo(() => {
    const ids = new Set(categories.map((c) => c.id))
    const kids = new Map<string | null, typeof categories>()
    for (const c of categories) {
      const parent = c.parentId && ids.has(c.parentId) ? c.parentId : null
      kids.set(parent, [...(kids.get(parent) ?? []), c])
    }
    const out: { id: string; name: string; depth: number }[] = []
    const walk = (parent: string | null, depth: number) => {
      for (const c of [...(kids.get(parent) ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'vi'))) {
        out.push({ id: c.id, name: c.name, depth })
        walk(c.id, depth + 1)
      }
    }
    walk(null, 0)
    return out
  }, [categories])

  const toggle = (d: PickerDrug) =>
    setPicked((m) => {
      const n = new Map(m)
      if (!n.delete(d.id)) n.set(d.id, { id: d.id, name: d.name })
      return n
    })
  const togglePage = () =>
    setPicked((m) => {
      const n = new Map(m)
      for (const d of selectable) {
        if (allOnPage) n.delete(d.id)
        else n.set(d.id, { id: d.id, name: d.name })
      }
      return n
    })
  const addOne = (d: PickerDrug) => {
    if (added.has(d.id)) return
    p.onAdd([{ id: d.id, name: d.name }], 'double-click')
    setPicked((m) => { const n = new Map(m); n.delete(d.id); return n })
  }
  const addPicked = () => {
    if (pickedList.length === 0) return
    p.onAdd(pickedList, 'selection')
    setPicked(new Map())
  }

  const cols = 5 + (p.costColumn ? 1 : 0) + (p.expiryColumn ? 1 : 0)

  return (
    <div className={cn('flex min-h-0 flex-col gap-2', p.className)}>
      <div className='flex flex-wrap items-center gap-2'>
        <div className='border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 flex h-8 w-full items-center gap-2 rounded-md border bg-transparent px-2.5 text-sm shadow-xs focus-within:ring-[3px] sm:w-64'>
          <Search className='text-muted-foreground size-4 shrink-0' />
          <input
            value={p.search}
            onChange={(e) => { p.onSearchChange(e.target.value); setPage(1) }}
            placeholder='Lọc theo mã, tên hàng'
            aria-label='Lọc danh sách theo mã, tên hàng'
            className='placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none'
          />
          {p.loading && <Loader2 className='text-muted-foreground size-4 shrink-0 animate-spin' />}
        </div>
        {cfg.category && (
          <Select value={f.categoryId || ALL} onValueChange={(v) => patch({ categoryId: v === ALL ? '' : v })}>
            <SelectTrigger size='sm' className='w-44' aria-label='Nhóm hàng'><SelectValue placeholder='Nhóm hàng' /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả nhóm hàng</SelectItem>
              {catRows.map((c) => (
                <SelectItem key={c.id} value={c.id}><span style={{ paddingInlineStart: c.depth * 12 }}>{c.name}</span></SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {cfg.manufacturer && (
          <Select value={f.manufacturer || ALL} onValueChange={(v) => patch({ manufacturer: v === ALL ? '' : v })}>
            <SelectTrigger size='sm' className='w-44' aria-label='Nhà sản xuất'><SelectValue placeholder='Nhà sản xuất' /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả nhà sản xuất</SelectItem>
              {manufacturers.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {cfg.location && (
          <Select value={f.locationId || ALL} onValueChange={(v) => patch({ locationId: v === ALL ? '' : v })}>
            <SelectTrigger size='sm' className='w-40' aria-label='Vị trí'><SelectValue placeholder='Vị trí' /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả vị trí</SelectItem>
              {p.locations.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {cfg.lowStock && <Toggle label='Sắp hết hàng' checked={f.lowStock} onChange={(v) => patch({ lowStock: v })} />}
        {cfg.inStock && <Toggle label='Chỉ hàng còn tồn' checked={f.inStock} onChange={(v) => patch({ inStock: v })} />}
        {cfg.nearExpiry && <Toggle label='Lô hết hạn/sắp hết hạn' checked={f.nearExpiry} onChange={(v) => patch({ nearExpiry: v })} />}
        {cfg.notAdded && <Toggle label='Chưa có trên phiếu' checked={f.notAdded} onChange={(v) => patch({ notAdded: v })} />}
        {p.supplier && (
          <Toggle label={p.supplier.label} checked={p.supplier.checked} onChange={(v) => { p.supplier!.onChange(v); setPage(1) }} />
        )}
      </div>

      <div className={cn('min-h-0 flex-1 overflow-hidden rounded-md border', p.bodyClassName)}>
        <Table className='min-w-2xl' containerClassName='h-full overflow-auto'>
          <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
            <TableRow className='hover:bg-transparent'>
              <TableHead className={cn(HEAD, 'w-10')}>
                <Checkbox checked={allOnPage} disabled={selectable.length === 0} onCheckedChange={togglePage} aria-label='Chọn tất cả hàng trên trang' />
              </TableHead>
              <TableHead className={cn(HEAD, 'w-28')}>Mã hàng</TableHead>
              <TableHead className={HEAD}>Tên hàng</TableHead>
              <TableHead className={cn(HEAD, 'w-24')}>ĐVT</TableHead>
              <TableHead className={cn(HEAD, 'w-24 text-end')}>Tồn</TableHead>
              {p.costColumn && <TableHead className={cn(HEAD, 'w-32 text-end')}>{p.costColumn.label}</TableHead>}
              {p.expiryColumn && <TableHead className={cn(HEAD, 'w-32 text-end')}>HSD gần nhất</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={cols} className='text-center whitespace-normal'>
                  <div className='py-12'>
                    <PackageSearch className='text-muted-foreground/60 mx-auto mb-3 size-10' />
                    <p className='text-muted-foreground text-sm'>{p.loading ? 'Đang tải...' : 'Không có hàng hoá phù hợp'}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
            {rows.map((d) => {
              const isAdded = added.has(d.id)
              const exp = p.expiryColumn ? p.ctx.expiryOf?.(d.id) : undefined
              const cost = p.costColumn?.of(d)
              return (
                <TableRow
                  key={d.id}
                  data-state={picked.has(d.id) && !isAdded ? 'selected' : undefined}
                  tabIndex={isAdded ? undefined : 0}
                  className={cn('focus-visible:bg-muted/50 cursor-pointer outline-none select-none', isAdded && 'text-muted-foreground cursor-default')}
                  onClick={() => !isAdded && toggle(d)}
                  onDoubleClick={() => addOne(d)}
                  // Bàn phím: Enter = thêm ngay (như bấm đúp), Space = tích/bỏ tích.
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget || isAdded) return
                    if (e.key === 'Enter') { e.preventDefault(); addOne(d) }
                    else if (e.key === ' ') { e.preventDefault(); toggle(d) }
                  }}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={isAdded || picked.has(d.id)}
                      disabled={isAdded}
                      onCheckedChange={() => toggle(d)}
                      aria-label={`Chọn ${d.name}`}
                    />
                  </TableCell>
                  <TableCell className='font-mono text-xs'>{d.code}</TableCell>
                  <TableCell className='whitespace-normal'>
                    <div className='flex items-center gap-2'>
                      <span className='font-medium'>{d.name}</span>
                      {isAdded && <Badge variant='secondary' className='shrink-0'>Đã thêm</Badge>}
                    </div>
                    {(d.genericName || d.strength) && (
                      <p className='text-muted-foreground text-xs'>{[d.genericName, d.strength].filter(Boolean).join(' · ')}</p>
                    )}
                  </TableCell>
                  <TableCell>{p.unitName(d.baseUnitId)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{(p.ctx.onHand.get(d.id) ?? 0).toLocaleString('vi-VN')}</TableCell>
                  {p.costColumn && (
                    <TableCell className='text-end tabular-nums'>{cost === undefined ? '—' : cost.toLocaleString('vi-VN')}</TableCell>
                  )}
                  {p.expiryColumn && (
                    <TableCell className={cn('text-end tabular-nums', isNearExpiry(exp) && 'text-destructive')}>
                      {exp ? formatIsoDate(exp) : '—'}
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        <span className='text-muted-foreground text-sm tabular-nums'>
          {shown.length.toLocaleString('vi-VN')} hàng · Bấm đúp (hoặc Enter) một dòng để thêm ngay
        </span>
        {p.totalAvailable !== undefined && p.totalAvailable > p.drugs.length && (
          <span className='text-sm text-amber-600 tabular-nums dark:text-amber-400'>
            Chỉ tải {p.drugs.length.toLocaleString('vi-VN')}/{p.totalAvailable.toLocaleString('vi-VN')} hàng — gõ mã/tên để tìm hàng khác
          </span>
        )}
        {pages > 1 && (
          <div className='flex items-center gap-1'>
            <Button variant='outline' size='icon' className='size-8' aria-label='Trang trước' disabled={cur <= 1} onClick={() => setPage(cur - 1)}>
              <ChevronLeft className='size-4' />
            </Button>
            <span className='px-1 text-sm tabular-nums'>{cur}/{pages}</span>
            <Button variant='outline' size='icon' className='size-8' aria-label='Trang sau' disabled={cur >= pages} onClick={() => setPage(cur + 1)}>
              <ChevronRight className='size-4' />
            </Button>
          </div>
        )}
        <div className='ms-auto flex items-center gap-2'>
          {p.footerExtra}
          <Button size='sm' disabled={pickedList.length === 0} onClick={addPicked}>
            <Plus className='size-4' />
            Thêm {pickedList.length > 0 ? `${pickedList.length} ` : ''}hàng đã chọn
          </Button>
        </div>
      </div>
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className='flex h-8 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm'>
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      {label}
    </label>
  )
}
