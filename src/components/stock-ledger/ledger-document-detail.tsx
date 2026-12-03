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

function errorText(error: unknown): string {
  const code = getApiError(error)?.code
  if (code === 'NOT_FOUND') return 'Phiếu này không còn trong sổ kho'
  if (code === 'BRANCH_ACCESS_DENIED')
    return 'Bạn không có quyền xem phiếu của chi nhánh này'
  return 'Không tải được chi tiết phiếu'
}

/** Phiếu rất nhiều dòng (vd. tồn đầu): chỉ dựng chừng này dòng đầu để không nặng trang. */
const MAX_LINES = 200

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
    const basisNote =
      !showDqg || bases.size !== 1
        ? null
        : bases.has('SENT')
          ? 'Cột Gửi CSDL: theo phiếu đã gửi lên CSDL Dược (dữ liệu lúc gửi)'
          : bases.has('CURRENT')
            ? 'Cột Gửi CSDL: dự kiến theo dữ liệu hiện tại (phiếu chưa gửi)'
            : null
    const notes = [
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
          <Table>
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
                {canSeeCost && (
                  <TableHead className='text-end'>Giá vốn/đv</TableHead>
                )}
                {showDqg && (
                  <TableHead title='Dòng này có được gửi lên CSDL Dược không, nếu không thì vì sao'>
                    Gửi CSDL
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l) => (
                <DetailLine
                  key={l.id}
                  l={l}
                  stockTake={stockTake}
                  showCost={canSeeCost}
                  showDqg={showDqg}
                />
              ))}
            </TableBody>
          </Table>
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

function DetailLine({
  l,
  stockTake,
  showCost,
  showDqg,
}: {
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
      <TableCell>{formatLotNumber(l.batch.batchNumber)}</TableCell>
      <TableCell className='whitespace-nowrap'>
        {l.batch.expiryDate
          ? formatIsoDate(l.batch.expiryDate.slice(0, 10))
          : '—'}
      </TableCell>
      {stockTake ? (
        <>
          <TableCell className='text-end tabular-nums'>
            {l.systemQuantity?.toLocaleString('vi-VN') ?? '—'}
          </TableCell>
          <TableCell className='text-end tabular-nums'>
            {l.actualQuantity?.toLocaleString('vi-VN') ?? '—'}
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
          {l.unitCost === null ? '—' : formatMoney(l.unitCost)}
        </TableCell>
      )}
      {showDqg && (
        <TableCell>
          {l.dqgLine === null ? (
            <span className='text-muted-foreground'>—</span>
          ) : l.dqgLine.sent ? (
            <span className='inline-flex items-center gap-1 text-green-700 dark:text-green-400'>
              <Check className='size-4' aria-hidden /> Gửi lên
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
