import { useRef } from 'react'
import { Check, X } from 'lucide-react'
import type {
  LedgerDetailLine,
  LedgerDocumentRow,
} from '@/api/adapters/be-stock-ledger-adapter'
import { LEDGER_DQG_REASON_LABELS } from '@/api/contract'
import { useStockLedgerDocumentDetail } from '@/api/hooks/use-stock-batches'
import { formatLotNumber } from '@/lib/default-lot'
import {
  formatDateTime,
  formatIsoDate,
  formatMoney,
} from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { useCanSeeCost } from '@/hooks/use-can'
import { usePagedList } from '@/hooks/use-paged-list'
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
import { ListPager } from '@/components/list-pager'

const signed = (n: number) => `${n > 0 ? '+' : ''}${n.toLocaleString('vi-VN')}`
const deltaClass = (n: number) =>
  n < 0
    ? 'text-destructive'
    : n > 0
      ? 'text-emerald-600'
      : 'text-muted-foreground'

/** Lý do không gửi: ưu tiên câu BE trả sẵn, thiếu thì tra bảng dự phòng, cuối cùng in mã. */
const reasonOf = (l: LedgerDetailLine) =>
  l.dqgLine?.reasonText ??
  (l.dqgLine?.reason
    ? (LEDGER_DQG_REASON_LABELS[l.dqgLine.reason] ?? l.dqgLine.reason)
    : null)

/** Trạng thái hiệu lực của dòng: lượt gửi chứa dòng (`slotStatus`), thiếu thì trạng thái gộp của phiếu. */
const slotOf = (l: LedgerDetailLine, docStatus?: string) =>
  l.dqgLine?.slotStatus ?? docStatus

/**
 * Nhãn dòng "có trong phiếu gửi" theo trạng thái lượt gửi chứa dòng: chỉ SENT mới là "Đã gửi lên"; lỗi/đang gửi/ngắt
 * kết nối thì nói rõ dòng nằm trong phiếu gửi nhưng chưa xác nhận; chờ gửi là "Sẽ gửi".
 */
function sentLabelOf(l: LedgerDetailLine, docStatus?: string): string {
  switch (slotOf(l, docStatus)) {
    case 'SENT':
      return 'Đã gửi lên'
    case 'ERROR':
      return 'Có trong phiếu gửi (phiếu đang lỗi)'
    case 'SENDING':
      return 'Có trong phiếu đang gửi'
    case 'PENDING':
      return l.dqgLine?.basis === 'SENT' ? 'Đã gửi lên' : 'Sẽ gửi'
    case 'DISCONNECTED':
      return 'Có trong phiếu gửi (chưa xác nhận - đã ngắt kết nối)'
    default:
      return l.dqgLine?.basis === 'SENT' ? 'Đã gửi lên' : 'Dự kiến gửi'
  }
}

/** Ghi chú đầu bảng giải thích cột "Gửi CSDL" theo nguồn dữ liệu (basis) và trạng thái các lượt gửi. */
function dqgBasisNote(
  bases: Set<string | null | undefined>,
  slots: Set<string | undefined>
) {
  if (bases.size !== 1) return null
  if (bases.has('SKIPPED'))
    return 'Phiếu không có dòng nào thuộc phạm vi liên thông nên không gửi lên CSDL Dược'
  if (slots.size > 1) return 'Trạng thái gửi theo từng lượt gửi của phiếu'
  const status = [...slots][0]
  if (bases.has('SENT')) {
    if (status === 'ERROR')
      return 'Cột Gửi CSDL: theo phiếu gửi lúc gửi, phiếu đang lỗi nên chưa lên CSDL Dược'
    if (status === 'SENDING')
      return 'Cột Gửi CSDL: theo phiếu đang gửi, chưa xác nhận lên CSDL Dược'
    if (status === 'DISCONNECTED')
      return 'Cột Gửi CSDL: theo phiếu gửi lúc gửi, chưa xác nhận lên CSDL Dược vì chi nhánh đã ngắt kết nối'
    return 'Cột Gửi CSDL: theo phiếu đã gửi lên CSDL Dược (dữ liệu lúc gửi)'
  }
  if (bases.has('CURRENT'))
    return 'Cột Gửi CSDL: dự kiến theo dữ liệu hiện tại (phiếu chưa gửi)'
  return null
}

function errorText(error: unknown): string {
  const code = getApiError(error)?.code
  if (code === 'NOT_FOUND') return 'Phiếu này không còn trong sổ kho'
  if (code === 'BRANCH_ACCESS_DENIED')
    return 'Bạn không có quyền xem phiếu của chi nhánh này'
  return 'Không tải được chi tiết phiếu'
}

/** Phiếu rất nhiều dòng (vd. tồn đầu): chỉ dựng chừng này dòng đầu để không nặng trang. */
const MAX_LINES = 200

/** Số dòng mỗi trang của bảng con. Dòng đã tải hết một lần từ BE nên phân trang phía client. */
const PAGE_SIZE = 20

/**
 * Chi tiết một phiếu của sổ kho (mở ngay dưới dòng). Gọi `GET /stock/movements/documents/detail` khi component được
 * dựng (= lúc mở dòng). Cột "Giá vốn/đv" theo quyền xem giá vốn; cột "Gửi CSDL" hiện khi phiếu có trạng thái liên
 * thông (`doc.dqg`), dòng không có thông tin thì "—". Kiểm kho: Tồn hệ thống / Thực đếm / Chênh lệch thay cột SL và
 * Tồn lô sau (Thực đếm chính là tồn lô sau; Chênh lệch là SL có dấu của BE, dòng khớp = 0).
 */
export function LedgerDocumentDetailPanel({
  doc,
  scoped = false,
  labelledBy,
}: {
  doc: LedgerDocumentRow
  /** Đang lọc ngày/hàng: dòng phiếu chỉ tính trong phạm vi lọc còn chi tiết là cả phiếu. */
  scoped?: boolean
  labelledBy?: string
}) {
  const canSeeCost = useCanSeeCost()
  const { data, isLoading, isError, error, refetch } =
    useStockLedgerDocumentDetail(
      {
        branchId: doc.branch.id,
        refType: doc.document.refType,
        refId: doc.document.refId,
        group: doc.type,
      },
      true
    )

  let body
  if (isLoading) {
    body = <Skeleton className='h-20 w-full' />
  } else if (isError) {
    body = (
      <div className='flex items-center gap-3 p-2 text-sm'>
        <span className='text-destructive'>{errorText(error)}</span>
        <Button variant='outline' size='sm' onClick={() => void refetch()}>
          Thử lại
        </Button>
      </div>
    )
  } else {
    const all = data?.lines ?? []
    const lines = all.slice(0, MAX_LINES)
    // Phiếu kiểm cũ có thể thiếu số liệu (null → "—") nên nhận biết theo loại nhóm.
    const stockTake = doc.type === 'STOCK_TAKE'
    const showDqg = doc.dqg !== null
    const bases = new Set(all.map((l) => l.dqgLine?.basis).filter(Boolean))
    const slots = new Set(
      all.filter((l) => l.dqgLine?.sent).map((l) => slotOf(l, doc.dqg?.status))
    )
    const basisNote = showDqg ? dqgBasisNote(bases, slots) : null
    // /detail mới hơn danh sách → ưu tiên `document` của nó.
    const document = data?.document.document ?? doc.document
    // Huỷ phiếu = bút toán đảo: chỉ nói "bù trừ về 0" khi tổng SL các dòng thật sự bằng 0.
    const cancelledNote = document.cancelled
      ? `Phiếu đã huỷ${document.cancelledAt ? ` ngày ${formatDateTime(document.cancelledAt)}` : ''}${
          !stockTake &&
          all.length > 0 &&
          all.reduce((s, l) => s + l.quantity, 0) === 0
            ? ': tổng SL đã bù trừ về 0'
            : ''
        }`
      : null
    const notes = [
      cancelledNote,
      basisNote,
      scoped
        ? 'Đang lọc: số liệu ở dòng phiếu chỉ tính phần trong phạm vi lọc, bảng dưới là toàn bộ phiếu'
        : null,
      all.length > MAX_LINES
        ? `Chỉ hiện ${MAX_LINES}/${all.length} dòng đầu của phiếu`
        : null,
    ].filter(Boolean)
    body =
      lines.length === 0 ? (
        <p className='p-2 text-sm text-muted-foreground'>
          Phiếu không có dòng nào
        </p>
      ) : (
        <>
          {notes.length > 0 && (
            <p className='text-xs text-muted-foreground'>{notes.join(' · ')}</p>
          )}
          <DetailTable
            lines={lines}
            stockTake={stockTake}
            showCost={canSeeCost}
            showDqg={showDqg}
            docStatus={doc.dqg?.status}
          />
        </>
      )
  }

  return (
    // stopPropagation: bấm/bôi đen trong panel không đóng dòng.
    <div
      role='region'
      aria-labelledby={labelledBy}
      className='space-y-2 border-l-2 border-l-primary px-4 py-2'
      onClick={(e) => e.stopPropagation()}
    >
      <div className='text-xs text-muted-foreground'>
        {doc.document.label} · {formatDateTime(doc.at)}
      </div>
      {body}
    </div>
  )
}

/**
 * Bảng dòng của phiếu: `table-fixed` + `colgroup` để độ rộng cột ổn định, giống nhau giữa mọi loại phiếu (cột "Hàng"
 * lấy phần còn lại, cột "Gửi CSDL" cho xuống dòng chứ không đẩy bảng). Phân trang phía client, 20 dòng/trang.
 */
function DetailTable({
  lines,
  stockTake,
  showCost,
  showDqg,
  docStatus,
}: {
  lines: LedgerDetailLine[]
  stockTake: boolean
  showCost: boolean
  showDqg: boolean
  docStatus?: string
}) {
  const paged = usePagedList(lines, PAGE_SIZE)
  const wrapRef = useRef<HTMLDivElement>(null)
  const goPage = (p: number) => {
    paged.setPage(p)
    // Giữ đầu bảng con trong tầm nhìn, không nhảy cuộn của trang.
    requestAnimationFrame(() =>
      wrapRef.current?.scrollIntoView({ block: 'nearest' })
    )
  }
  const numCol = 'w-28'
  return (
    <div ref={wrapRef} className='space-y-1'>
      <Table className='w-full min-w-[1100px] table-fixed'>
        <colgroup>
          <col />
          <col className='w-32' />
          <col className='w-28' />
          {stockTake ? (
            <>
              <col className={numCol} />
              <col className={numCol} />
              <col className={numCol} />
            </>
          ) : (
            <>
              <col className={numCol} />
              <col className={numCol} />
            </>
          )}
          {showCost && <col className='w-32' />}
          {showDqg && <col className='w-60' />}
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead>Hàng</TableHead>
            <TableHead>Lô</TableHead>
            <TableHead>HSD</TableHead>
            {stockTake ? (
              <>
                <TableHead className='text-end'>Tồn hệ thống</TableHead>
                <TableHead className='text-end'>Thực đếm</TableHead>
                <TableHead className='text-end'>Chênh lệch</TableHead>
              </>
            ) : (
              <>
                <TableHead className='text-end'>SL</TableHead>
                <TableHead
                  className='text-end'
                  title='Tồn của riêng lô sau giao dịch'
                >
                  Tồn lô sau
                </TableHead>
              </>
            )}
            {showCost && <TableHead className='text-end'>Giá vốn/đv</TableHead>}
            {showDqg && (
              <TableHead title='Dòng này có được gửi lên CSDL Dược không, nếu không thì vì sao'>
                Gửi CSDL
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {paged.pageItems.map((l) => (
            <DetailLine
              key={l.id}
              l={l}
              stockTake={stockTake}
              showCost={showCost}
              showDqg={showDqg}
              docStatus={docStatus}
            />
          ))}
        </TableBody>
      </Table>
      <ListPager paged={{ ...paged, setPage: goPage }} pageSize={PAGE_SIZE} />
    </div>
  )
}

function DetailLine({
  l,
  stockTake,
  showCost,
  showDqg,
  docStatus,
}: {
  docStatus?: string
  l: LedgerDetailLine
  stockTake: boolean
  showCost: boolean
  showDqg: boolean
}) {
  const reason = reasonOf(l)
  // Chênh lệch = SL có dấu của BE; nếu thực đếm − hệ thống khác thì báo bằng dấu * (tồn đã đổi giữa lúc đếm và chốt).
  const counted =
    l.actualQuantity !== null && l.systemQuantity !== null
      ? l.actualQuantity - l.systemQuantity
      : null
  return (
    <TableRow>
      <TableCell>
        <div className='flex items-center gap-1.5'>
          <span className='font-medium'>{l.product.name}</span>
          {l.isReversal && (
            <span className='rounded border border-destructive/60 px-1 text-[11px] text-destructive'>
              Bút toán huỷ
            </span>
          )}
          {l.product.type !== 'DRUG' && (
            <span className='rounded border px-1 text-[11px] text-muted-foreground'>
              Hàng hoá
            </span>
          )}
        </div>
        <div className='font-mono text-xs text-muted-foreground'>
          {l.product.code}
        </div>
      </TableCell>
      {/* TableCell mặc định whitespace-nowrap; bảng table-fixed nên mã lô dài (MAU261209-SP0024) phải được phép ngắt giữa chừng, không thì tràn sang cột HSD. */}
      <TableCell className='break-all whitespace-normal'>
        {formatLotNumber(l.batch.batchNumber)}
      </TableCell>
      <TableCell className='whitespace-nowrap'>
        {l.batch.expiryDate
          ? formatIsoDate(l.batch.expiryDate.slice(0, 10))
          : '-'}
      </TableCell>
      {stockTake ? (
        <>
          <TableCell className='text-end tabular-nums'>
            {l.systemQuantity?.toLocaleString('vi-VN') ?? '-'}
          </TableCell>
          <TableCell className='text-end tabular-nums'>
            {l.actualQuantity?.toLocaleString('vi-VN') ?? '-'}
          </TableCell>
          <TableCell
            className={cn('text-end tabular-nums', deltaClass(l.quantity))}
            title={
              counted !== null && counted !== l.quantity
                ? `Thực đếm − Tồn hệ thống = ${signed(counted)}`
                : undefined
            }
          >
            {signed(l.quantity)}
            {counted !== null && counted !== l.quantity ? '*' : ''}
          </TableCell>
        </>
      ) : (
        <>
          <TableCell
            className={cn('text-end tabular-nums', deltaClass(l.quantity))}
          >
            {signed(l.quantity)}
          </TableCell>
          <TableCell className='text-end tabular-nums'>
            {l.balanceAfter.toLocaleString('vi-VN')}
          </TableCell>
        </>
      )}
      {showCost && (
        <TableCell className='text-end tabular-nums'>
          {l.unitCost === null ? '-' : formatMoney(l.unitCost)}
        </TableCell>
      )}
      {showDqg && (
        <TableCell className='break-words whitespace-normal'>
          {l.dqgLine === null ? (
            <span className='text-muted-foreground'>-</span>
          ) : l.dqgLine.sent ? (
            <span className='inline-flex items-center gap-1 text-green-700 dark:text-green-400'>
              <Check className='size-4' aria-hidden />{' '}
              {sentLabelOf(l, docStatus)}
            </span>
          ) : (
            <span className='inline-flex items-start gap-1 text-muted-foreground'>
              <X className='mt-0.5 size-4 shrink-0' aria-hidden />
              <span>{reason ?? 'Không gửi'}</span>
            </span>
          )}
        </TableCell>
      )}
    </TableRow>
  )
}
