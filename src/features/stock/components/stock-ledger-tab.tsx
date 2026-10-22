import { useState } from 'react'
import { BE_MOVEMENT_TYPES, BE_MOVEMENT_TYPE_TO_FE, STOCK_MOVEMENT_LABELS } from '@/api/contract'
import { useBranchStore } from '@/stores/branch-store'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import { Input } from '@/components/ui/input'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'

const ALL = 'ALL'

/**
 * Tab "Sổ kho" (chỉ chế độ BE): lọc loại + khoảng ngày rồi giao cho `StockMovementsList`.
 * Bộ lọc/chi nhánh nằm trong query key của danh sách → đổi là reset về trang đầu.
 */
export function StockLedgerTab() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const [type, setType] = useState(ALL)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className='h-9 w-48'>
            <SelectValue placeholder='Loại giao dịch' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả loại</SelectItem>
            {BE_MOVEMENT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {STOCK_MOVEMENT_LABELS[BE_MOVEMENT_TYPE_TO_FE[t]]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type='date'
          aria-label='Từ ngày'
          className='h-9 w-40'
          value={fromDate}
          max={toDate || undefined}
          onChange={(e) => setFromDate(e.target.value)}
        />
        <span className='text-muted-foreground text-sm'>→</span>
        <Input
          type='date'
          aria-label='Đến ngày'
          className='h-9 w-40'
          value={toDate}
          min={fromDate || undefined}
          onChange={(e) => setToDate(e.target.value)}
        />
      </div>
      <StockMovementsList
        branchId={branchId}
        type={type === ALL ? undefined : type}
        fromDate={fromDate || undefined}
        toDate={toDate || undefined}
      />
    </div>
  )
}
