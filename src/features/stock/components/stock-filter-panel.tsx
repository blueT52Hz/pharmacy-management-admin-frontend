import { BATCH_STATUS_LABELS, BE_MOVEMENT_TYPES, BE_MOVEMENT_TYPE_TO_FE, STOCK_MOVEMENT_LABELS, batchStatusSchema } from '@/api/contract'
import { EXPIRY_LABELS, type ExpiryStatus } from '@/lib/expiry'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { DocDateFilterSection } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { FilterSection, SelectFilter } from '@/features/drugs/components/products-filter-sections'
import { useStockFilters } from './stock-filters-context'

const EXPIRY_OPTIONS = Object.keys(EXPIRY_LABELS) as ExpiryStatus[]
const LEDGER_TYPE_OPTIONS = [
  { value: 'ALL', label: 'Tất cả loại' },
  ...BE_MOVEMENT_TYPES.map((t) => ({ value: t, label: STOCK_MOVEMENT_LABELS[BE_MOVEMENT_TYPE_TO_FE[t]] })),
]

/** Bật/tắt một giá trị trong danh sách chọn nhiều. */
const toggle = <T,>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v))

/** Mục lọc của Theo lô: Hạn dùng, (BE) Trạng thái lô, Lô hết hàng. */
function BatchFilters() {
  const { filters, beMode, patch } = useStockFilters()
  return (
    <>
      <FilterSection title='Hạn dùng' active={filters.expiry.length > 0}>
        <div className='space-y-2'>
          {EXPIRY_OPTIONS.map((s) => (
            <Label key={s} className='flex items-center gap-2 font-normal'>
              <Checkbox
                checked={filters.expiry.includes(s)}
                onCheckedChange={(v) => patch({ expiry: toggle(filters.expiry, s, v === true) })}
              />
              {EXPIRY_LABELS[s]}
            </Label>
          ))}
        </div>
      </FilterSection>
      {beMode && (
        <FilterSection title='Trạng thái lô' active={filters.batchStatus.length > 0}>
          <div className='space-y-2'>
            {batchStatusSchema.options.map((s) => (
              <Label key={s} className='flex items-center gap-2 font-normal'>
                <Checkbox
                  checked={filters.batchStatus.includes(s)}
                  onCheckedChange={(v) => patch({ batchStatus: toggle(filters.batchStatus, s, v === true) })}
                />
                {BATCH_STATUS_LABELS[s]}
              </Label>
            ))}
          </div>
        </FilterSection>
      )}
      {beMode && (
        <FilterSection title='Lô hết hàng' active={filters.includeEmpty}>
          <Label className='flex items-center gap-2 font-normal'>
            <Checkbox checked={filters.includeEmpty} onCheckedChange={(v) => patch({ includeEmpty: v === true })} />
            Gồm lô đã hết hàng
          </Label>
        </FilterSection>
      )}
    </>
  )
}

/** Mục lọc của Sổ kho: Thời gian (mặc định toàn thời gian), Loại giao dịch. */
function LedgerFilters() {
  const { filters, patch } = useStockFilters()
  return (
    <>
      <DocDateFilterSection title='Thời gian' allTime value={filters.ledgerDate} onChange={(ledgerDate) => patch({ ledgerDate })} />
      <FilterSection title='Loại giao dịch' active={Boolean(filters.ledgerType)}>
        <SelectFilter
          ariaLabel='Loại giao dịch'
          options={LEDGER_TYPE_OPTIONS}
          value={filters.ledgerType || 'ALL'}
          onChange={(v) => patch({ ledgerType: v === 'ALL' ? '' : v })}
        />
      </FilterSection>
    </>
  )
}

/** Cột lọc trái của trang tồn kho — nội dung đổi theo cách xem đang chọn. */
export function StockFilterPanel() {
  const { filters, reset, activeCount } = useStockFilters()
  return (
    <DocFilterAside storageKey='stock-filter-collapsed'>
      <div className='space-y-3'>
        <div className='flex items-center justify-between'>
          <span className='text-sm font-semibold'>Bộ lọc</span>
          {activeCount > 0 && (
            <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
          )}
        </div>
        {filters.view === 'batches' && <BatchFilters />}
        {filters.view === 'ledger' && <LedgerFilters />}
        {filters.view === 'products' && (
          // BE tồn theo hàng chỉ hỗ trợ tìm theo mã/tên (ô tìm trên bảng), chưa có lọc khác.
          <p className='text-muted-foreground text-sm'>
            Tồn theo hàng chỉ tìm theo mã, tên hàng ở ô tìm kiếm. Chỉ gồm hàng đã từng có lô tại chi nhánh.
          </p>
        )}
      </div>
    </DocFilterAside>
  )
}
