import { useState } from 'react'
import { Info } from 'lucide-react'
import { STOCK_LEDGER_TYPES, STOCK_LEDGER_TYPE_LABELS, STOCK_REF_TYPE_LABELS } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { useBranchStore, useChainViewActive } from '@/stores/branch-store'
import { todayIso } from '@/lib/format-display'
import { ConfigDrawer } from '@/components/config-drawer'
import { DateInput } from '@/components/date-input'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LedgerProductPicker, type LedgerProduct } from './ledger-product-picker'
import { StockLedgerTable } from './stock-ledger-table'

const ALL = '__all__'

/**
 * Màn "Sổ kho": biến động kho của chi nhánh (ADMIN xem được toàn chuỗi), mới nhất trước, "Xem thêm" theo cursor.
 * Hai chế độ tự đổi theo bộ lọc hàng:
 * - Không lọc hàng → mỗi PHIẾU một dòng (`GET /stock/movements/documents`), bấm dòng xem chi tiết + cột Liên thông.
 * - Lọc MỘT hàng → thẻ kho từng bút toán (`GET /stock/movements`), có Tồn lô sau / Tồn thuốc sau.
 * Lọc loại biến động, loại chứng từ, khoảng ngày (giờ VN) dùng chung cho cả hai.
 */
export function StockLedger() {
  const canView = useCan('stock:read')
  const canAll = useCanAccessAllBranches()
  const { data: branches = [] } = useBranches()
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  // Toàn chuỗi → mặc định "Tất cả chi nhánh" (không ngầm theo chi nhánh làm việc).
  const chain = useChainViewActive()

  const [branchPick, setBranchPick] = useState<string | undefined>()
  const branchValue = branchPick ?? (chain ? ALL : selectedBranchId) ?? (canAll ? ALL : branches[0]?.id) ?? ALL
  const branchId = branchValue === ALL ? undefined : branchValue

  const [product, setProduct] = useState<LedgerProduct | null>(null)
  const [type, setType] = useState<string | undefined>()
  const [refType, setRefType] = useState<string | undefined>()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const today = todayIso()
  const rangeError = fromDate && toDate && fromDate > toDate ? 'Từ ngày phải trước hoặc bằng Đến ngày' : null
  const filtered = !!product || !!type || !!refType || !!fromDate || !!toDate
  const reset = () => {
    setProduct(null)
    setType(undefined)
    setRefType(undefined)
    setFromDate('')
    setToDate('')
  }


  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='stock-ledger-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Sổ kho</h2>
          <p className='text-muted-foreground'>Mọi lần nhập, bán, chuyển, kiểm kho, xuất dùng nội bộ, xuất huỷ… làm thay đổi tồn kho.</p>
        </div>

        {!canView ? (
          <ForbiddenNotice what='sổ kho' />
        ) : (
          <>
            <div data-tour='stock-ledger-note' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Info className='mt-0.5 size-4 shrink-0' />
              <p>
                Mới nhất ở trên. Bấm vào một phiếu để xem từng hàng, lô và việc có gửi lên CSDL Dược hay không. Chọn một hàng ở
                bộ lọc để xem thẻ kho từng giao dịch, có "Tồn lô sau" và "Tồn thuốc sau".
              </p>
            </div>

            <div data-tour='stock-ledger-filters' className='flex flex-wrap items-center gap-2'>
              <Select value={branchValue} onValueChange={setBranchPick}>
                <SelectTrigger size='sm' className='h-8 w-48' aria-label='Chi nhánh'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {canAll && <SelectItem value={ALL}>Tất cả chi nhánh</SelectItem>}
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <LedgerProductPicker value={product} onChange={setProduct} />
              <Select value={type ?? ALL} onValueChange={(v) => setType(v === ALL ? undefined : v)}>
                <SelectTrigger size='sm' className='h-8 w-44' aria-label='Loại biến động'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Mọi loại biến động</SelectItem>
                  {STOCK_LEDGER_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {STOCK_LEDGER_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={refType ?? ALL} onValueChange={(v) => setRefType(v === ALL ? undefined : v)}>
                <SelectTrigger size='sm' className='h-8 w-44' aria-label='Loại chứng từ'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Mọi chứng từ</SelectItem>
                  {Object.entries(STOCK_REF_TYPE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className='text-muted-foreground text-sm'>Từ</span>
              <DateInput value={fromDate} onChange={setFromDate} max={toDate || today} size='sm' className='w-36' aria-label='Từ ngày' />
              <span className='text-muted-foreground text-sm'>Đến</span>
              <DateInput value={toDate} onChange={setToDate} min={fromDate || undefined} max={today} size='sm' className='w-36' aria-label='Đến ngày' />
              {filtered && (
                <Button variant='ghost' className='h-8 px-2' onClick={reset}>
                  Bỏ lọc
                </Button>
              )}
            </div>

            {rangeError && <p className='text-destructive text-sm'>{rangeError}</p>}

            {!rangeError && (
              <StockLedgerTable
                branchId={branchId}
                product={product}
                type={type}
                refType={refType}
                fromDate={fromDate || undefined}
                toDate={toDate || undefined}
                filtered={filtered}
              />
            )}
          </>
        )}
      </Main>
    </>
  )
}
