import { useMemo, useState } from 'react'
import { useCanSeeCost } from '@/hooks/use-can'
import { MOVEMENT_SUMMARY_MAX_DAYS, type MovementSummaryRow } from '@/api/contract'
import { useMovementSummary } from '@/api/hooks/use-stock-reports'
import { daysBetweenInclusive } from '@/lib/date-range'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ReportQueryGate } from './report-query-gate'
import type { DateRange } from './report-filters'

/** Cột chi tiết theo loại. BE trả có dấu (bán/huỷ/chuyển đi/trả NCC ≤ 0): hiện trị tuyệt đối, riêng Điều chỉnh giữ dấu. */
const DETAIL_COLS: { key: keyof MovementSummaryRow; label: string; signed?: boolean }[] = [
  { key: 'importQty', label: 'Nhập NCC' },
  { key: 'saleQty', label: 'Bán' },
  { key: 'transferInQty', label: 'Chuyển đến' },
  { key: 'transferOutQty', label: 'Chuyển đi' },
  { key: 'adjustQty', label: 'Điều chỉnh', signed: true },
  { key: 'disposeQty', label: 'Huỷ' },
  { key: 'returnInQty', label: 'Khách trả' },
  { key: 'returnOutQty', label: 'Trả NCC' },
]

const fmt = (n: number) => n.toLocaleString('vi-VN')
const fmtSigned = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n))

/** Cột giá trị tiền (giá vốn trên từng bút toán), bật bằng công tắc "Giá trị". */
const VALUE_COLS: { key: keyof MovementSummaryRow; label: string }[] = [
  { key: 'openingValue', label: 'GT tồn đầu' },
  { key: 'inValue', label: 'GT nhập' },
  { key: 'outValue', label: 'GT xuất' },
  { key: 'closingValue', label: 'GT tồn cuối' },
]

const NUMERIC_KEYS = [
  'opening',
  'inQty',
  'outQty',
  'closing',
  ...VALUE_COLS.map((c) => c.key),
  ...DETAIL_COLS.map((c) => c.key),
] as const

export function MovementSummaryTab({
  range,
  branchId,
}: {
  range: DateRange
  branchId?: string
}) {
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState(false)
  const [valueOn, setShowValue] = useState(false)
  // Không có quyền xem giá nhập: BE trả các cột giá trị = null (K8) → ẩn công tắc "Giá trị".
  const seeCost = useCanSeeCost()
  const showValue = seeCost && valueOn

  const days = daysBetweenInclusive(range.from, range.to)
  const tooLong = days > MOVEMENT_SUMMARY_MAX_DAYS
  // Kỳ quá dài: hook tự tắt (enabled=false), UI chỉ báo.
  const { data, isLoading, error } = useMovementSummary({
    branchId,
    fromDate: range.from,
    toDate: range.to,
  })

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const all = data?.rows ?? []
    return q
      ? all.filter((r) => `${r.drugCode} ${r.drugName}`.toLowerCase().includes(q))
      : all
  }, [data, search])

  const totals = useMemo(() => {
    const t = Object.fromEntries(NUMERIC_KEYS.map((k) => [k, 0])) as Record<string, number>
    for (const r of rows) for (const k of NUMERIC_KEYS) t[k] += r[k] as number
    return t
  }, [rows])

  if (days < 1) {
    return (
      <Alert variant='destructive'>
        <AlertTitle>Khoảng ngày không hợp lệ</AlertTitle>
        <AlertDescription>Ngày bắt đầu sau ngày kết thúc. Hãy chọn lại khoảng ngày.</AlertDescription>
      </Alert>
    )
  }

  if (tooLong) {
    return (
      <Alert variant='destructive'>
        <AlertTitle>Kỳ báo cáo quá dài</AlertTitle>
        <AlertDescription>
          Kỳ báo cáo tối đa {MOVEMENT_SUMMARY_MAX_DAYS} ngày (đang chọn {days} ngày). Hãy thu hẹp khoảng ngày.
        </AlertDescription>
      </Alert>
    )
  }

  const colCount = 7 + (showValue ? VALUE_COLS.length : 0) + (detail ? DETAIL_COLS.length : 0)
  const valueCells = (src: Record<string, number> | MovementSummaryRow) =>
    showValue &&
    VALUE_COLS.map((c) => (
      <TableCell key={c.key} className='text-end tabular-nums'>{fmt(Math.round(src[c.key] as number))}</TableCell>
    ))
  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center gap-4'>
        <Input
          className='h-8 w-64'
          placeholder='Tìm theo mã hoặc tên thuốc'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className='flex items-center gap-2'>
          <Switch id='movement-detail' checked={detail} onCheckedChange={setDetail} />
          <Label htmlFor='movement-detail'>Chi tiết theo loại</Label>
        </div>
        {seeCost && (
          <div className='flex items-center gap-2'>
            <Switch id='movement-value' checked={showValue} onCheckedChange={setShowValue} />
            <Label htmlFor='movement-value'>Giá trị</Label>
          </div>
        )}
      </div>

      <ReportQueryGate isLoading={isLoading} error={error}>
        <Card>
          <CardContent className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã</TableHead>
                  <TableHead>Tên thuốc</TableHead>
                  <TableHead>ĐVT</TableHead>
                  <TableHead className='text-end'>Tồn đầu</TableHead>
                  <TableHead className='text-end'>Nhập</TableHead>
                  <TableHead className='text-end'>Xuất</TableHead>
                  <TableHead className='text-end'>Tồn cuối</TableHead>
                  {showValue && VALUE_COLS.map((c) => <TableHead key={c.key} className='text-end'>{c.label}</TableHead>)}
                  {detail &&
                    DETAIL_COLS.map((c) => (
                      <TableHead key={c.key} className='text-end'>
                        {c.label}
                      </TableHead>
                    ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={colCount} className='h-24 text-center'>
                      Không có phát sinh trong kỳ
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {rows.map((r) => (
                      <TableRow key={r.drugId}>
                        <TableCell>{r.drugCode}</TableCell>
                        <TableCell>{r.drugName}</TableCell>
                        <TableCell className='text-muted-foreground'>{r.baseUnitName}</TableCell>
                        <TableCell className='text-end tabular-nums'>{fmt(r.opening)}</TableCell>
                        <TableCell className='text-end tabular-nums'>{fmt(r.inQty)}</TableCell>
                        <TableCell className='text-end tabular-nums'>{fmt(r.outQty)}</TableCell>
                        <TableCell className='text-end tabular-nums'>{fmt(r.closing)}</TableCell>
                        {valueCells(r)}
                        {detail &&
                          DETAIL_COLS.map((c) => {
                            const v = r[c.key] as number
                            return (
                              <TableCell key={c.key} className='text-end tabular-nums'>
                                {c.signed ? fmtSigned(v) : fmt(Math.abs(v))}
                              </TableCell>
                            )
                          })}
                      </TableRow>
                    ))}
                    {/* Dòng tổng theo các dòng đang hiện (sau khi tìm). */}
                    <TableRow className='bg-muted/50 font-medium'>
                      <TableCell colSpan={3}>Tổng ({rows.length} thuốc)</TableCell>
                      <TableCell className='text-end tabular-nums'>{fmt(totals.opening)}</TableCell>
                      <TableCell className='text-end tabular-nums'>{fmt(totals.inQty)}</TableCell>
                      <TableCell className='text-end tabular-nums'>{fmt(totals.outQty)}</TableCell>
                      <TableCell className='text-end tabular-nums'>{fmt(totals.closing)}</TableCell>
                      {valueCells(totals)}
                      {detail &&
                        DETAIL_COLS.map((c) => (
                          <TableCell key={c.key} className='text-end tabular-nums'>
                            {c.signed ? fmtSigned(totals[c.key]) : fmt(Math.abs(totals[c.key]))}
                          </TableCell>
                        ))}
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <p className='text-muted-foreground text-xs'>
          Số lượng theo đơn vị gốc. Toàn chuỗi: chuyển kho nội bộ bù trừ nhau. Giá trị = số lượng × giá vốn lô lúc phát sinh.
        </p>
      </ReportQueryGate>
    </div>
  )
}
