import { useEffect, useState } from 'react'
import { GOODS_RECEIPT_STATUS_LABELS, goodsReceiptStatusSchema } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useGoodsReceiptStaff } from '@/api/hooks/use-goods-receipts'
import { usePurchaseExpenseTypes } from '@/api/hooks/use-purchase-expense-types'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useBranchStore } from '@/stores/branch-store'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DocDateFilterSection } from '@/components/stock-doc/doc-date-filter-section'
import { DocFilterAside } from '@/components/stock-doc/doc-filter-aside'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'
import { DEFAULT_GR_STATUSES } from '../goods-receipts-search'
import { statusesOf, useGoodsReceiptsSearch } from './use-goods-receipts-search'

const ALL_STATUSES = goodsReceiptStatusSchema.options
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const ids = (v?: string[]) => (v?.length ? v : undefined)

/** Ô "Số hóa đơn đầu vào": gõ xong mới ghi URL. */
function InvoiceNoInput() {
  const { search, patch } = useGoodsReceiptsSearch()
  const [text, setText] = useState(search.invoiceNo ?? '')
  const q = useDebouncedValue(text.trim(), 300)
  useEffect(() => {
    if ((search.invoiceNo ?? '') !== q) patch({ invoiceNo: q || undefined })
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if ((search.invoiceNo ?? '') !== q) setText(search.invoiceNo ?? '')
  }, [search.invoiceNo]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Input className='h-8' placeholder='Nhập số hóa đơn' aria-label='Số hóa đơn đầu vào' value={text} onChange={(e) => setText(e.target.value)} />
}

/** Thứ tự như KiotViet: Trạng thái, Thời gian, Người tạo, Số hóa đơn đầu vào, Người nhập (+ Chi phí nhập trả NCC khi bật). */
function FilterContent() {
  const { search, patch, reset, activeCount } = useGoodsReceiptsSearch()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: staff = [] } = useGoodsReceiptStaff(branchId)
  const { data: expenseTypes = [] } = usePurchaseExpenseTypes()
  const expensesOn = useStoreSettings().settings.purchaseExpenseEnabled
  const real = isRealDomain('goods-receipt')
  const statuses = statusesOf(search)
  const people = staff.map((u) => ({ value: u.id, label: u.fullName }))
  const expenseOptions = expenseTypes.filter((t) => t.kind === 'supplier').map((t) => ({ value: t.id, label: t.name }))

  const toggleStatus = (s: (typeof ALL_STATUSES)[number], on: boolean) => {
    // R9: BE lọc một trạng thái → tick = chọn riêng trạng thái đó; bỏ tick = không lọc.
    if (real) return patch({ statuses: on ? [s] : [] })
    const next = on ? [...statuses, s] : statuses.filter((x) => x !== s)
    // Đúng mặc định → xoá khỏi URL. Bỏ hết = không lọc trạng thái (server hiểu rỗng là tất cả).
    patch({ statuses: sameSet(next, DEFAULT_GR_STATUSES) ? undefined : next })
  }

  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>}
      </div>
      <FilterSection title={real ? 'Trạng thái (chọn một)' : 'Trạng thái'} active={Boolean(search.statuses)}>
        <div className='space-y-2'>
          {ALL_STATUSES.map((s) => (
            <Label key={s} className='flex items-center gap-2 font-normal'>
              <Checkbox checked={statuses.includes(s)} onCheckedChange={(v) => toggleStatus(s, v === true)} />
              {GOODS_RECEIPT_STATUS_LABELS[s]}
            </Label>
          ))}
        </div>
      </FilterSection>
      <DocDateFilterSection title={real ? 'Ngày lập phiếu' : 'Thời gian'} value={search} onChange={patch} />
      <FilterSection title='Người tạo' active={Boolean(search.createdBy?.length)}>
        {real ? <><Input className='h-8' disabled placeholder='Chọn người tạo' /><BeMissingNote /></>
          : <MultiSelectFilter placeholder='Chọn người tạo' options={people} value={search.createdBy ?? []} onChange={(v) => patch({ createdBy: ids(v) })} />}
      </FilterSection>
      <FilterSection title='Số hóa đơn đầu vào' active={Boolean(search.invoiceNo)}>
        <InvoiceNoInput />
      </FilterSection>
      <FilterSection title='Người nhập' active={Boolean(search.receiverIds?.length)}>
        {real ? <><Input className='h-8' disabled placeholder='Chọn người nhập' /><BeMissingNote /></>
          : <MultiSelectFilter placeholder='Chọn người nhập' options={people} value={search.receiverIds ?? []} onChange={(v) => patch({ receiverIds: ids(v) })} />}
      </FilterSection>
      {expensesOn && !real && (
        <FilterSection title='Chi phí nhập trả NCC' active={Boolean(search.expenseTypeIds?.length)}>
          <MultiSelectFilter placeholder='Chọn loại chi phí' options={expenseOptions} value={search.expenseTypeIds ?? []}
            onChange={(v) => patch({ expenseTypeIds: ids(v) })} />
        </FilterSection>
      )}
    </div>
  )
}

/** Cột lọc trái của danh sách phiếu nhập. */
export function GoodsReceiptsFilterPanel() {
  return (
    <DocFilterAside storageKey='goods-receipts-filter-collapsed'>
      <FilterContent />
    </DocFilterAside>
  )
}
