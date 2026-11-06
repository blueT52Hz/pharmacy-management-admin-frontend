import { useState } from 'react'
import { Info } from 'lucide-react'
import { BE_MOVEMENT_TYPES, BE_MOVEMENT_TYPE_TO_FE, STOCK_MOVEMENT_LABELS, STOCK_REF_TYPE_LABELS } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { useBranchStore } from '@/stores/branch-store'
import { todayIso } from '@/lib/format-display'
import { ConfigDrawer } from '@/components/config-drawer'
import { DateInput } from '@/components/date-input'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LedgerProductPicker, type LedgerProduct } from './ledger-product-picker'

const ALL = '__all__'

/**
 * Màn "Sổ kho": mọi biến động kho của chi nhánh (ADMIN xem được toàn chuỗi), mới nhất trước, "Xem thêm" theo cursor.
 * Lọc hàng, loại biến động, loại chứng từ, khoảng ngày (giờ VN). Chọn một hàng + một chi nhánh và không lọc loại/
 * chứng từ/đến ngày → thêm cột "Tồn thuốc sau". Chỉ chế độ BE (`stock` thật): `GET /stock/movements`.
 */
export function StockLedger() {
  const canView = useCan('stock:read')
  const canAll = useCanAccessAllBranches()
  const real = isRealDomain('stock')
  const { data: branches = [] } = useBranches()
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)

  const [branchPick, setBranchPick] = useState<string | undefined>()
  const branchValue = branchPick ?? selectedBranchId ?? (canAll ? ALL : branches[0]?.id) ?? ALL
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

  // Vì sao không có cột "Tồn thuốc sau" — chỉ nhắc khi đã chọn hàng.
  const balanceHint = !product
    ? null
    : !branchId
      ? 'Chọn một chi nhánh để xem cột "Tồn thuốc sau".'
      : type || refType || toDate
        ? 'Bỏ lọc loại biến động, loại chứng từ và "Đến ngày" để xem cột "Tồn thuốc sau".'
        : null

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Sổ kho</h2>
          <p className='text-muted-foreground'>Mọi lần nhập, bán, chuyển, điều chỉnh, xuất huỷ… làm thay đổi tồn kho.</p>
        </div>

        {!canView ? (
          <ForbiddenNotice what='sổ kho' />
        ) : !real ? (
          <Alert>
            <AlertTitle>Màn này cần dữ liệu kho thật</AlertTitle>
            <AlertDescription>Bật domain `stock` (VITE_REAL_DOMAINS) để xem sổ kho từ hệ thống.</AlertDescription>
          </Alert>
        ) : (
          <>
            <div className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Info className='mt-0.5 size-4 shrink-0' />
              <p>
                Mới nhất ở trên. "Tồn lô sau" là tồn của riêng lô ở dòng đó. Chọn một hàng (và một chi nhánh) để xem
                thêm "Tồn thuốc sau" — tồn tổng mọi lô của hàng sau từng giao dịch.
              </p>
            </div>

            <div className='flex flex-wrap items-center gap-2'>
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
                  {BE_MOVEMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {STOCK_MOVEMENT_LABELS[BE_MOVEMENT_TYPE_TO_FE[t]]}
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
              <DateInput value={fromDate} onChange={setFromDate} max={toDate || today} className='h-8 w-36' aria-label='Từ ngày' placeholder='Từ ngày' />
              <span className='text-muted-foreground text-sm'>–</span>
              <DateInput value={toDate} onChange={setToDate} min={fromDate || undefined} max={today} className='h-8 w-36' aria-label='Đến ngày' placeholder='Đến ngày' />
              {filtered && (
                <Button variant='ghost' className='h-8 px-2' onClick={reset}>
                  Bỏ lọc
                </Button>
              )}
            </div>

            {rangeError && <p className='text-destructive text-sm'>{rangeError}</p>}
            {balanceHint && <p className='text-muted-foreground text-sm'>{balanceHint}</p>}

            {!rangeError && (
              <div className='overflow-x-auto rounded-md border p-2'>
                <StockMovementsList
                  branchId={branchId}
                  productId={product?.id}
                  type={type}
                  refType={refType}
                  fromDate={fromDate || undefined}
                  toDate={toDate || undefined}
                  hideProduct={!!product}
                  productBalance
                  emptyText={filtered ? 'Không có giao dịch nào khớp bộ lọc' : 'Chưa có giao dịch kho'}
                />
              </div>
            )}
          </>
        )}
      </Main>
    </>
  )
}
