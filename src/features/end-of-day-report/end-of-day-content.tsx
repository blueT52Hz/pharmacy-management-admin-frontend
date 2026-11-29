import { Info } from 'lucide-react'
import type { EndOfDayReport } from '@/api/contract'
import { formatIsoDate, formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { KpiCard } from '@/components/kpi-card'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { isEmptyDay, methodRows, sumRows } from './end-of-day-calc'

const qty = (n: number) => n.toLocaleString('vi-VN')
/** Số âm (hoàn nhiều hơn thu, chi nhiều hơn thu) tô đỏ. */
const neg = (n: number) => (n < 0 ? 'text-destructive' : undefined)

export function EndOfDayContent({ report, onToday }: { report: EndOfDayReport; onToday?: () => void }) {
  const rows = methodRows(report)
  const total = sumRows(rows)
  const cash = rows.find((r) => r.method === 'CASH')
  const { sales, supplier } = report

  return (
    <div className='space-y-4'>
      <div data-tour='end-of-day-note' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
        <Info className='mt-0.5 size-4 shrink-0' />
        <p>
          Dòng tiền trong ngày {formatIsoDate(report.date)} (giờ Việt Nam): tiền hoàn cho khách tính vào{' '}
          <b>ngày hoàn</b>, kể cả hoá đơn bán từ hôm trước — nên có thể khác báo cáo Doanh thu (trừ hoàn về ngày bán
          gốc). Số liệu có thể trễ tối đa 1 phút.
        </p>
      </div>

      {isEmptyDay(report) ? (
        <Card>
          <CardContent className='flex flex-col items-center gap-2 py-14 text-center'>
            <p className='font-medium'>Không có giao dịch nào trong ngày {formatIsoDate(report.date)}</p>
            <p className='text-muted-foreground text-sm'>Không bán, không hoàn tiền, không nhập hàng hay chi trả NCC.</p>
            {onToday && (
              <button type='button' className='text-primary text-sm underline-offset-4 hover:underline' onClick={onToday}>
                Xem hôm nay
              </button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div data-tour='end-of-day-kpis' className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
            <KpiCard label='Thu bán hàng' value={formatMoney(sales.grossAmount)} note={`${qty(sales.orderCount)} hoá đơn`} />
            <KpiCard
              label='Hoàn tiền khách'
              value={formatMoney(sales.refundAmount)}
              tone={sales.refundAmount > 0 ? 'text-destructive' : undefined}
              note={sales.cancelledCount > 0 ? `${qty(sales.cancelledCount)} hoá đơn huỷ trong ngày` : undefined}
            />
            <KpiCard label='Thực thu bán hàng' value={formatMoney(sales.netAmount)} tone={neg(sales.netAmount)} note='Thu − hoàn' />
            <KpiCard
              label='Chi trả nhà cung cấp'
              value={formatMoney(supplier.paymentAmount)}
              note={`${qty(supplier.paymentCount)} phiếu chi`}
            />
            <KpiCard
              label='Nhập hàng'
              value={formatMoney(supplier.receiptAmount)}
              note={`${qty(supplier.receiptCount)} phiếu nhập hoàn thành`}
            />
            <KpiCard
              label='Tiền mặt ròng'
              value={formatMoney(cash?.remain ?? 0)}
              tone={neg(cash?.remain ?? 0)}
              note='Thu tiền mặt − hoàn − chi NCC: tiền két thay đổi trong ngày'
            />
          </div>

          <Card data-tour='end-of-day-methods'>
            <CardHeader>
              <CardTitle>Theo hình thức thanh toán</CardTitle>
              <CardDescription>Dùng để chốt két và đối chiếu sao kê ngân hàng / máy POS thẻ</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hình thức</TableHead>
                    <TableHead className='text-end'>Thu bán hàng</TableHead>
                    <TableHead className='text-end'>Hoàn khách</TableHead>
                    <TableHead className='text-end'>Chi NCC</TableHead>
                    <TableHead className='text-end'>Còn lại</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.method}>
                      <TableCell className='font-medium'>{r.label}</TableCell>
                      <TableCell className='text-end tabular-nums'>{formatMoney(r.received)}</TableCell>
                      <TableCell className='text-end tabular-nums'>{r.refunded ? `−${formatMoney(r.refunded)}` : formatMoney(0)}</TableCell>
                      <TableCell className='text-end tabular-nums'>{r.supplierPaid ? `−${formatMoney(r.supplierPaid)}` : formatMoney(0)}</TableCell>
                      <TableCell className={cn('text-end font-medium tabular-nums', neg(r.remain))}>{formatMoney(r.remain)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell>Tổng</TableCell>
                    <TableCell className='text-end tabular-nums'>{formatMoney(total.received)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{total.refunded ? `−${formatMoney(total.refunded)}` : formatMoney(0)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{total.supplierPaid ? `−${formatMoney(total.supplierPaid)}` : formatMoney(0)}</TableCell>
                    <TableCell className={cn('text-end tabular-nums', neg(total.remain))}>{formatMoney(total.remain)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>

          {report.byBranch.length > 1 && <EndOfDayByBranch report={report} />}

          <div className='grid gap-4 lg:grid-cols-2'>
            <Card data-tour='end-of-day-top-products'>
              <CardHeader>
                <CardTitle>Top 10 sản phẩm bán trong ngày</CardTitle>
                <CardDescription>Theo tiền bán; số lượng tính theo đơn vị gốc</CardDescription>
              </CardHeader>
              <CardContent>
                {report.topProducts.length === 0 ? (
                  <p className='text-muted-foreground py-6 text-center text-sm'>Không có sản phẩm nào được bán</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className='w-8'>#</TableHead>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead className='text-end'>SL</TableHead>
                        <TableHead className='text-end'>Tiền bán</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.topProducts.map((p, i) => (
                        <TableRow key={p.productId}>
                          <TableCell>{i + 1}</TableCell>
                          <TableCell className='max-w-56 truncate' title={p.productName}>{p.productName}</TableCell>
                          <TableCell className='text-end tabular-nums'>{qty(p.qtyBase)}</TableCell>
                          <TableCell className='text-end tabular-nums'>{formatMoney(p.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card data-tour='end-of-day-staff'>
              <CardHeader>
                <CardTitle>Theo nhân viên</CardTitle>
                <CardDescription>Thực thu = thu − hoàn trong ngày; nhân viên chỉ có hoàn tiền sẽ âm</CardDescription>
              </CardHeader>
              <CardContent>
                {report.byStaff.length === 0 ? (
                  <p className='text-muted-foreground py-6 text-center text-sm'>Không có hoá đơn nào gắn nhân viên</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nhân viên</TableHead>
                        <TableHead className='text-end'>Số hoá đơn</TableHead>
                        <TableHead className='text-end'>Thực thu</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.byStaff.map((s) => (
                        <TableRow key={s.staffId}>
                          <TableCell className='max-w-56 truncate' title={s.staffName}>{s.staffName}</TableCell>
                          <TableCell className='text-end tabular-nums'>{qty(s.orderCount)}</TableCell>
                          <TableCell className={cn('text-end font-medium tabular-nums', neg(s.netAmount))}>
                            {formatMoney(s.netAmount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

/** Toàn chuỗi / nhiều chi nhánh: mỗi chi nhánh một dòng, dòng Tổng lấy từ tổng báo cáo (= tổng các dòng). */
function EndOfDayByBranch({ report }: { report: EndOfDayReport }) {
  const { sales, supplier } = report
  return (
    <Card data-tour='end-of-day-branches'>
      <CardHeader>
        <CardTitle>Theo chi nhánh</CardTitle>
        <CardDescription>
          Thu, hoàn, nhập hàng và chi nhà cung cấp trong ngày của từng chi nhánh. Chi NCC tính theo chi nhánh lập phiếu chi
          — có thể khác báo cáo nhà cung cấp (tính theo chi nhánh của phiếu nhập được thanh toán).
        </CardDescription>
      </CardHeader>
      <CardContent className='overflow-x-auto'>
        <Table className='min-w-3xl'>
          <TableHeader>
            <TableRow>
              <TableHead>Chi nhánh</TableHead>
              <TableHead className='text-end'>Số HĐ</TableHead>
              <TableHead className='text-end'>Huỷ</TableHead>
              <TableHead className='text-end'>Thu bán hàng</TableHead>
              <TableHead className='text-end'>Hoàn khách</TableHead>
              <TableHead className='text-end'>Thực thu</TableHead>
              <TableHead className='text-end'>Nhập hàng</TableHead>
              <TableHead className='text-end'>Chi NCC</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.byBranch.map((b) => (
              <TableRow key={b.branchId}>
                <TableCell className='max-w-56 truncate font-medium' title={b.branchName}>{b.branchName}</TableCell>
                <TableCell className='text-end tabular-nums'>{qty(b.orderCount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{qty(b.cancelledCount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{formatMoney(b.grossAmount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{b.refundAmount ? `−${formatMoney(b.refundAmount)}` : formatMoney(0)}</TableCell>
                <TableCell className={cn('text-end font-medium tabular-nums', neg(b.netAmount))}>{formatMoney(b.netAmount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{formatMoney(b.receiptAmount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{formatMoney(b.paymentAmount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Tổng</TableCell>
              <TableCell className='text-end tabular-nums'>{qty(sales.orderCount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{qty(sales.cancelledCount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{formatMoney(sales.grossAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{sales.refundAmount ? `−${formatMoney(sales.refundAmount)}` : formatMoney(0)}</TableCell>
              <TableCell className={cn('text-end tabular-nums', neg(sales.netAmount))}>{formatMoney(sales.netAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{formatMoney(supplier.receiptAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{formatMoney(supplier.paymentAmount)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}
