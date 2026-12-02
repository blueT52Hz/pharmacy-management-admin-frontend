import { useState } from 'react'
import { Info, Loader2 } from 'lucide-react'
import { BATCH_STATUS_LABELS, type BatchStatus } from '@/api/contract'
import type { BeStockBatchView } from '@/api/adapters/be-stock-adapter'
import { useBranches } from '@/api/hooks/use-branches'
import { useBatchesPage } from '@/api/hooks/use-stock-batches'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useCanAccessAllBranches, useCanSeeCost } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatMoneyOrDash } from '@/lib/format-display'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { useBranchStore, useChainViewActive } from '@/stores/branch-store'
import { BranchCodeName } from '@/components/chain-view/branch-column'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DrugLotRowActions } from '@/features/drugs/components/drug-lot-row-actions'
import { BatchDetailSheet } from './batch-detail-sheet'
import { ExpiryCell } from './expiry-cell'

const ALL = '__all__'
const PAGE_SIZE = 20
const EXPIRY_OPTIONS = [
  { value: '0', label: 'Đã hết hạn' },
  { value: '30', label: 'Hết hạn trong 30 ngày' },
  { value: '60', label: 'Hết hạn trong 60 ngày' },
  { value: '90', label: 'Hết hạn trong 90 ngày' },
]

const qty = (n: number) => n.toLocaleString('vi-VN')

/**
 * Màn "Lô hàng": mọi lô của chi nhánh (hoặc toàn chuỗi với ADMIN) trên một bảng — tìm theo số lô / tên / mã hàng, lọc
 * trạng thái lô, cận hạn, còn tồn; cách ly / thu hồi / mở khoá ngay trên dòng (cần `stock-batch:block`); bấm dòng xem
 * thông tin lô + sổ kho của lô. Chỉ chế độ BE (`stock` thật): `GET /stock/batches`, BE sắp HSD tăng dần.
 */
export function Batches() {
  const canView = useCan('stock:read')
  const canAll = useCanAccessAllBranches()
  // Không có quyền xem giá nhập: BE trả importPrice = null (K8) → ẩn 2 cột tiền.
  const seeCost = useCanSeeCost()
  const real = isRealDomain('stock')
  const { data: branches = [] } = useBranches()
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  // Toàn chuỗi → mặc định "Tất cả chi nhánh" (không ngầm theo chi nhánh làm việc).
  const chain = useChainViewActive()

  // Mặc định theo chi nhánh đang làm việc; ADMIN chọn được "Tất cả chi nhánh".
  const [branchPick, setBranchPick] = useState<string | undefined>()
  const branchValue = branchPick ?? (chain ? ALL : selectedBranchId) ?? (canAll ? ALL : branches[0]?.id) ?? ALL
  const branchId = branchValue === ALL ? undefined : branchValue
  const colCount = 7 + (branchId ? 0 : 1) + (seeCost ? 2 : 0)

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 350)
  const [status, setStatus] = useState<BatchStatus | undefined>()
  const [expiring, setExpiring] = useState<string | undefined>()
  const [inStockOnly, setInStockOnly] = useState(true)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<BeStockBatchView | null>(null)

  // Đổi bộ lọc → về trang 1 (chỉnh state lúc render thay vì effect).
  const scope = JSON.stringify([branchId, search, status, expiring, inStockOnly])
  const [prevScope, setPrevScope] = useState(scope)
  if (scope !== prevScope) {
    setPrevScope(scope)
    setPage(1)
  }

  const { data, isLoading, isFetching, error } = useBatchesPage({
    page,
    limit: PAGE_SIZE,
    branchId,
    search,
    status,
    inStockOnly,
    expiringWithinDays: expiring === undefined ? undefined : Number(expiring),
  })
  const rows = data?.hits ?? []
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  const filtered = !!search || !!status || expiring !== undefined || !inStockOnly

  const reset = () => {
    setSearchInput('')
    setStatus(undefined)
    setExpiring(undefined)
    setInStockOnly(true)
  }

  const body = (() => {
    if (!real) {
      return (
        <Alert>
          <AlertTitle>Màn này cần dữ liệu kho thật</AlertTitle>
          <AlertDescription>Bật domain `stock` (VITE_REAL_DOMAINS) để xem lô hàng từ hệ thống.</AlertDescription>
        </Alert>
      )
    }
    if (error) {
      return isForbiddenError(error) ? (
        <ForbiddenNotice what='lô hàng' />
      ) : (
        <Alert variant='destructive'>
          <AlertTitle>Không tải được danh sách lô</AlertTitle>
          <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
        </Alert>
      )
    }
    return (
      <>
        <div data-tour='batches-table' className='overflow-x-auto rounded-md border'>
          <Table className='min-w-4xl'>
            <TableHeader>
              <TableRow>
                {/* Tất cả chi nhánh: cột Chi nhánh (mã + tên) đứng đầu. */}
                {!branchId && <TableHead>Chi nhánh</TableHead>}
                <TableHead>Số lô</TableHead>
                <TableHead>Hàng hoá</TableHead>
                <TableHead>Hạn dùng</TableHead>
                <TableHead className='text-end'>Tồn</TableHead>
                <TableHead className='text-end'>Khả dụng</TableHead>
                {seeCost && <TableHead className='text-end'>Giá nhập</TableHead>}
                {seeCost && <TableHead className='text-end'>Giá trị tồn</TableHead>}
                <TableHead>Trạng thái</TableHead>
                <TableHead className='w-10' />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={colCount}>
                      <Skeleton className='h-8 w-full' />
                    </TableCell>
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={colCount} className='h-24 text-center'>
                    {filtered ? 'Không có lô nào khớp bộ lọc' : 'Chi nhánh chưa có lô còn tồn'}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((b) => (
                  <TableRow
                    key={b.id}
                    tabIndex={0}
                    className='cursor-pointer'
                    onClick={() => setSelected(b)}
                    onKeyDown={(e) => e.key === 'Enter' && setSelected(b)}
                  >
                    {!branchId && <TableCell><BranchCodeName branchId={b.branch.id} fallbackName={b.branch.name} /></TableCell>}
                    <TableCell className='font-medium'>{b.batchNumber}</TableCell>
                    <TableCell>
                      <div className='max-w-64 truncate' title={b.product.name}>{b.product.name}</div>
                      <div className='text-muted-foreground text-xs'>{b.product.code}</div>
                    </TableCell>
                    <TableCell><ExpiryCell date={b.expiryDate} /></TableCell>
                    <TableCell className='text-end tabular-nums'>
                      {qty(b.quantityOnHand)} <span className='text-muted-foreground text-xs'>{b.product.baseUnit.name}</span>
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>
                      {qty(b.availableQuantity)}
                      {b.reservedQuantity > 0 && (
                        <div className='text-muted-foreground text-xs'>giữ {qty(b.reservedQuantity)}</div>
                      )}
                    </TableCell>
                    {seeCost && <TableCell className='text-end tabular-nums'>{formatMoneyOrDash(b.importPrice)}</TableCell>}
                    {seeCost && (
                      <TableCell className='text-end tabular-nums'>
                        {formatMoneyOrDash(b.importPrice === null ? null : b.quantityOnHand * b.importPrice)}
                      </TableCell>
                    )}
                    <TableCell>
                      <BatchStatusBadge
                        status={b.status}
                        reason={b.blockedReason}
                        blockedAt={b.blockedAt}
                        blockedByName={b.blockedByUser?.fullName}
                      />
                    </TableCell>
                    {/* Chặn click lan lên dòng (mở sheet) khi bấm menu thao tác. */}
                    <TableCell onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <DrugLotRowActions
                        target={{
                          batchId: b.id,
                          drugId: b.product.id,
                          drugName: b.product.name,
                          lotNumber: b.batchNumber,
                          status: b.status,
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {data && data.total > 0 && (
          <div data-tour='batches-pagination' className='flex items-center justify-between text-sm'>
            <span className='text-muted-foreground'>{qty(data.total)} lô · sắp xếp theo hạn dùng gần nhất</span>
            <div className='flex items-center gap-2'>
              <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Trước
              </Button>
              <span className='whitespace-nowrap tabular-nums'>
                Trang {page} / {totalPages}
              </span>
              <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Sau
              </Button>
            </div>
          </div>
        )}
      </>
    )
  })()

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='batches-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Lô hàng</h2>
          <p className='text-muted-foreground'>Toàn bộ lô trong kho: hạn dùng, tồn, giá nhập, trạng thái cách ly / thu hồi.</p>
        </div>

        {!canView ? (
          <ForbiddenNotice what='lô hàng' />
        ) : (
          <>
            <div data-tour='batches-note' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Info className='mt-0.5 size-4 shrink-0' />
              <p>
                Lô cách ly hoặc thu hồi vẫn nằm trong kho nhưng không bán được. "Khả dụng" = tồn trừ phần đang giữ cho
                hoá đơn chưa thu. Bấm một dòng để xem sổ kho của lô.
              </p>
            </div>

            {real && (
              <div data-tour='batches-filters' className='flex flex-wrap items-center gap-2'>
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder='Tìm số lô, tên hoặc mã hàng...'
                  className='h-8 w-64'
                />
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
                <Select value={status ?? ALL} onValueChange={(v) => setStatus(v === ALL ? undefined : (v as BatchStatus))}>
                  <SelectTrigger size='sm' className='h-8 w-40' aria-label='Trạng thái lô'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Mọi trạng thái</SelectItem>
                    {(Object.keys(BATCH_STATUS_LABELS) as BatchStatus[]).map((s) => (
                      <SelectItem key={s} value={s}>
                        {BATCH_STATUS_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={expiring ?? ALL} onValueChange={(v) => setExpiring(v === ALL ? undefined : v)}>
                  <SelectTrigger size='sm' className='h-8 w-48' aria-label='Hạn dùng'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Mọi hạn dùng</SelectItem>
                    {EXPIRY_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className='flex items-center gap-2'>
                  <Checkbox id='batch-in-stock' checked={inStockOnly} onCheckedChange={(v) => setInStockOnly(v === true)} />
                  <Label htmlFor='batch-in-stock' className='font-normal'>
                    Chỉ lô còn tồn
                  </Label>
                </div>
                {filtered && (
                  <Button variant='ghost' className='h-8 px-2' onClick={reset}>
                    Bỏ lọc
                  </Button>
                )}
                {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
              </div>
            )}

            {body}
            <BatchDetailSheet batch={selected} onClose={() => setSelected(null)} />
          </>
        )}
      </Main>
    </>
  )
}
