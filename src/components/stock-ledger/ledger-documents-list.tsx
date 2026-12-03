import {
  Fragment,
  memo,
  useCallback,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { ChevronRight } from 'lucide-react'
import type { LedgerDocumentRow } from '@/api/adapters/be-stock-ledger-adapter'
import {
  LEDGER_DOC_SCREENS,
  STOCK_LEDGER_TYPE_LABELS,
  type LedgerDocScreen,
  type StockLedgerType,
} from '@/api/contract'
import type { BeLedgerDocumentsFilter } from '@/api/hooks/stock-be-api'
import { useStockLedgerDocuments } from '@/api/hooks/use-stock-batches'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { useCanSeeCost } from '@/hooks/use-can'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { BranchCodeName } from '@/components/chain-view/branch-column'
import { DqgDocLink } from '@/components/dqg-doc-link'
import { LedgerDocumentDetailPanel } from './ledger-document-detail'
import { LedgerDqgBadge } from './ledger-dqg-badge'

export interface LedgerDocumentsListProps {
  filter: BeLedgerDocumentsFilter
  /** Thông báo khi không có phiếu nào (mặc định "Chưa có giao dịch kho"). */
  emptyText?: string
}

/** Chứng từ → thứ DqgDocLink cần. Thiếu màn / mã / ngày (vd. tồn đầu hàng) hoặc màn lạ → chữ thường, không link. */
function docLinkOf(doc: LedgerDocumentRow) {
  const d = doc.document
  if (
    !d.code ||
    !d.date ||
    !(LEDGER_DOC_SCREENS as readonly string[]).includes(d.screen ?? '')
  )
    return null
  return {
    screen: d.screen as LedgerDocScreen,
    id: d.refId,
    code: d.code,
    date: d.date,
  }
}

/**
 * Sổ kho gom theo phiếu (`/stock/movements/documents`): mỗi phiếu một dòng, mới nhất trước, "Xem thêm" theo cursor.
 * Bấm dòng (hoặc nút mũi tên / Enter/Space khi dòng đang focus) mở chi tiết ngay dưới dòng — gọi API chi tiết lúc mở;
 * bấm lại để đóng; bôi đen chữ trong dòng không mở. Component được `key` theo bộ lọc nên đổi lọc là đóng hết.
 * Cột "Tổng giá trị" theo QUYỀN xem giá vốn (không theo dữ liệu đã tải) — có quyền mà BE trả null thì "—".
 */
export function LedgerDocumentsList({
  filter,
  emptyText,
}: LedgerDocumentsListProps) {
  const {
    data,
    isLoading,
    isError,
    isFetchNextPageError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useStockLedgerDocuments(filter)
  const canSeeCost = useCanSeeCost()
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(new Set())
  const toggle = useCallback((key: string) => {
    setOpenKeys((prev) => {
      const next = new Set(prev)
      if (!next.delete(key)) next.add(key)
      return next
    })
  }, [])
  const rows = useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data])

  if (isLoading) return <Skeleton className='h-32 w-full' />
  // Lỗi cả bảng chỉ khi chưa có dữ liệu; lỗi "Xem thêm" giữ nguyên bảng (xử lý ở chân bảng).
  if (isError && !data) {
    return (
      <div className='flex items-center gap-3 p-2 text-sm'>
        <span className='text-destructive'>Không tải được sổ kho</span>
        <Button variant='outline' size='sm' onClick={() => void refetch()}>
          Thử lại
        </Button>
      </div>
    )
  }
  if (rows.length === 0)
    return (
      <p className='p-2 text-sm text-muted-foreground'>
        {emptyText ?? 'Chưa có giao dịch kho'}
      </p>
    )

  // Không lọc chi nhánh (Tất cả / Toàn chuỗi) → thêm cột Chi nhánh.
  const showBranch = !filter.branchId
  const showValue = canSeeCost
  const colSpan = 8 + (showBranch ? 1 : 0) + (showValue ? 1 : 0)
  // Đang lọc ngày/hàng: số liệu dòng phiếu chỉ tính phần trong phạm vi lọc còn chi tiết là cả phiếu.
  const scoped = !!(filter.fromDate || filter.toDate || filter.productId)

  return (
    <div className='space-y-2'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className='w-6'>
              <span className='sr-only'>Chi tiết</span>
            </TableHead>
            <TableHead>Thời gian</TableHead>
            <TableHead>Loại</TableHead>
            <TableHead>Chứng từ</TableHead>
            {showBranch && <TableHead>Chi nhánh</TableHead>}
            <TableHead className='text-end'>Số mặt hàng</TableHead>
            <TableHead className='text-end'>Tổng SL</TableHead>
            {showValue && (
              <TableHead className='text-end'>Tổng giá trị</TableHead>
            )}
            <TableHead>Người thực hiện</TableHead>
            <TableHead title='Trạng thái gửi cả phiếu lên CSDL Dược. Bấm vào dòng để xem từng hàng có được gửi không (cột "Gửi CSDL")'>
              Liên thông CSDL
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((d) => (
            <DocumentRows
              key={d.key}
              doc={d}
              open={openKeys.has(d.key)}
              onToggle={toggle}
              showBranch={showBranch}
              showValue={showValue}
              colSpan={colSpan}
              scoped={scoped}
            />
          ))}
        </TableBody>
      </Table>
      {hasNextPage && (
        <div className='flex flex-col items-center gap-1'>
          {isFetchNextPageError && !isFetchingNextPage && (
            <span className='text-xs text-destructive'>
              Không tải thêm được
            </span>
          )}
          <Button
            variant='outline'
            size='sm'
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            {isFetchingNextPage
              ? 'Đang tải…'
              : isFetchNextPageError
                ? 'Thử lại'
                : 'Xem thêm'}
          </Button>
        </div>
      )}
    </div>
  )
}

interface DocumentRowsProps {
  doc: LedgerDocumentRow
  open: boolean
  /** Ổn định giữa các lần render (nhận khoá phiếu) để `memo` có tác dụng. */
  onToggle: (key: string) => void
  showBranch: boolean
  showValue: boolean
  colSpan: number
  scoped: boolean
}

const DocumentRows = memo(function DocumentRows({
  doc: d,
  open,
  onToggle,
  showBranch,
  showValue,
  colSpan,
  scoped,
}: DocumentRowsProps) {
  const uid = useId()
  const buttonId = `${uid}-toggle`
  const detailId = `${uid}-detail`
  const tx = useMemo(
    () => ({
      docCode: d.document.label,
      docLink: docLinkOf(d),
      branchId: d.branch.id,
      branchName: d.branch.name,
    }),
    [d]
  )
  const toggle = () => onToggle(d.key)

  const onClick = (e: MouseEvent<HTMLTableRowElement>) => {
    // Đang bôi đen chữ trong dòng (để copy mã…) → không coi là bấm mở.
    const sel = window.getSelection()
    if (
      sel &&
      !sel.isCollapsed &&
      sel.toString() !== '' &&
      e.currentTarget.contains(sel.anchorNode)
    )
      return
    toggle()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTableRowElement>) => {
    // Phím từ link/nút bên trong dòng thì để nguyên chức năng của chúng.
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      toggle()
    }
  }
  // Ưu tiên nhãn BE trả; thiếu thì nhãn dự phòng của FE.
  const label =
    d.typeLabel ||
    (STOCK_LEDGER_TYPE_LABELS[d.type as StockLedgerType] ?? d.type)

  return (
    <Fragment>
      <TableRow
        tabIndex={0}
        className='cursor-pointer'
        onClick={onClick}
        onKeyDown={onKeyDown}
      >
        <TableCell className='w-6 pe-0'>
          <button
            type='button'
            id={buttonId}
            aria-expanded={open}
            aria-controls={open ? detailId : undefined}
            aria-label={`Chi tiết ${d.document.label}`}
            className='flex size-5 items-center justify-center rounded focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
            onClick={(e) => {
              // Dòng cũng bắt click; chặn để không bật/tắt hai lần.
              e.stopPropagation()
              toggle()
            }}
          >
            <ChevronRight
              className={cn(
                'size-4 text-muted-foreground transition-transform',
                open && 'rotate-90'
              )}
              aria-hidden
            />
          </button>
        </TableCell>
        <TableCell className='whitespace-nowrap'>
          {formatDateTime(d.at)}
        </TableCell>
        <TableCell>{label}</TableCell>
        <TableCell className='text-xs whitespace-nowrap'>
          {/* Chỉ chặn nổi bọt ở link thật; bấm phần trống của ô vẫn mở dòng. */}
          <span className='inline-block' onClick={(e) => e.stopPropagation()}>
            <DqgDocLink tx={tx} />
          </span>
          {d.document.cancelled && (
            <CancelledBadge at={d.document.cancelledAt} />
          )}
        </TableCell>
        {showBranch && (
          <TableCell>
            <BranchCodeName
              branchId={d.branch.id}
              fallbackName={d.branch.name}
            />
          </TableCell>
        )}
        <TableCell className='text-end tabular-nums'>
          {d.itemCount.toLocaleString('vi-VN')}
        </TableCell>
        <TableCell
          className={cn(
            'text-end tabular-nums',
            d.totalQuantity < 0
              ? 'text-destructive'
              : d.totalQuantity > 0
                ? 'text-emerald-600'
                : 'text-muted-foreground'
          )}
        >
          {d.totalQuantity > 0 ? '+' : ''}
          {d.totalQuantity.toLocaleString('vi-VN')}
        </TableCell>
        {showValue && (
          <TableCell className='text-end tabular-nums'>
            {d.totalValue === null ? '—' : formatMoney(d.totalValue)}
          </TableCell>
        )}
        <TableCell>{d.createdBy?.fullName || '—'}</TableCell>
        <TableCell>
          <LedgerDqgBadge dqg={d.dqg} />
        </TableCell>
      </TableRow>
      {open && (
        <TableRow id={detailId} className='hover:bg-transparent'>
          <TableCell
            colSpan={colSpan}
            className='bg-muted/20 p-0 whitespace-normal'
          >
            <LedgerDocumentDetailPanel
              doc={d}
              scoped={scoped}
              labelledBy={buttonId}
            />
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  )
})

/** Badge "Đã huỷ" cạnh chứng từ; ngày huỷ ở dòng phụ (BE chưa trả ngày thì chỉ hiện badge). */
function CancelledBadge({ at }: { at: string | null }) {
  return (
    <div className='mt-0.5 flex flex-col items-start gap-0.5'>
      <Badge
        variant='outline'
        className='border-destructive/60 text-destructive'
      >
        Đã huỷ
      </Badge>
      {at && (
        <span className='text-muted-foreground'>huỷ {formatDateTime(at)}</span>
      )}
    </div>
  )
}
