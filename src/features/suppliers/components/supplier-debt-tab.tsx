import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { FileDown, SlidersHorizontal, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { SUPPLIER_LEDGER_KIND_LABELS, type SupplierLedgerRow, type SupplierListItem } from '@/api/contract'
import { fetchSupplierLedgerAll, useSupplierLedger } from '@/api/hooks/use-supplier-debt'
import { isAggregatedPaidRow } from '@/api/hooks/supplier-debt-be-api'
import { isRealDomain } from '@/api/real-domains'
import { BeMissing } from '@/components/be-missing'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { SupplierAdjustmentDialog } from './supplier-adjustment-dialog'
import { SupplierAdjustmentDetailDialog, SupplierPaymentDetailDialog } from './supplier-debt-doc-dialogs'
import { downloadSupplierLedgerCsv } from './supplier-debt-export'
import { SupplierPaymentDialog } from './supplier-payment-dialog'
import { money } from './suppliers-columns'

const ALL = '__all'
const signed = (n: number) => `${n > 0 ? '' : n < 0 ? '-' : ''}${money(Math.abs(n))}`

/** Tab "Nợ cần trả nhà cung cấp" (KiotViet): sổ nợ theo giao dịch + Xuất file công nợ / Thanh toán / Điều chỉnh. */
export function SupplierDebtTab({ supplier }: { supplier: SupplierListItem }) {
  const canWrite = useCan('supplier-debt:write')
  // Chế độ BE: thanh toán = cập nhật thanh toán phiếu nhập → cần thêm quyền xác nhận phiếu.
  const beDebt = isRealDomain('goods-receipt')
  const canPay = useCan('goods-receipt:confirm') || !beDebt
  // Điều chỉnh là chứng từ toàn chuỗi → cần xem mọi chi nhánh.
  const chainWide = useCanAccessAllBranches()
  const canAdjust = chainWide && canWrite
  const [page, setPage] = useState(1)
  const [kind, setKind] = useState<SupplierLedgerRow['kind'] | undefined>()
  const { data, isLoading } = useSupplierLedger(supplier.id, page, kind)
  const [paying, setPaying] = useState(false)
  const [adjusting, setAdjusting] = useState(false)
  const [openPayment, setOpenPayment] = useState<string | null>(null)
  const [openAdjustment, setOpenAdjustment] = useState<string | null>(null)

  const exportFile = async () => {
    try {
      downloadSupplierLedgerCsv(supplier.code, await fetchSupplierLedgerAll(supplier.id))
    } catch {
      toast.error('Không xuất được file công nợ')
    }
  }

  /**
   * Mã phiếu: PN mở phiếu nhập; THN mở phiếu trả (về danh sách, mở sẵn); TTPN/DCN mở dialog chi tiết.
   * Chế độ BE: dòng "Đã trả (luỹ kế)" là tổng hợp — BE không có chứng từ chi → mã là mã phiếu nhập, bọc BeMissing, không mở.
   */
  const codeCell = (r: SupplierLedgerRow) =>
    beDebt && isAggregatedPaidRow(r) ? (
      <BeMissing>{r.code}</BeMissing>
    ) : r.kind === 'receipt' ? (
      <Link to='/goods-receipts/$id' params={{ id: r.id }} className='text-primary font-medium hover:underline'>{r.code}</Link>
    ) : r.kind === 'return' ? (
      <Link to='/purchase-returns/$id' params={{ id: r.id }} className='text-primary font-medium hover:underline'>{r.code}</Link>
    ) : (
      <button type='button' className='text-primary font-medium hover:underline'
        onClick={() => (r.kind === 'payment' ? setOpenPayment(r.id) : setOpenAdjustment(r.id))}>
        {r.code}
      </button>
    )

  const last = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  return (
    <div className='space-y-2'>
      {/* Lọc loại giao dịch như KiotViet ("Tất cả giao dịch"). */}
      <Select value={kind ?? ALL} onValueChange={(v) => { setKind(v === ALL ? undefined : (v as SupplierLedgerRow['kind'])); setPage(1) }}>
        <SelectTrigger aria-label='Lọc loại giao dịch' className='h-8 w-48'><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Tất cả giao dịch</SelectItem>
          {(Object.keys(SUPPLIER_LEDGER_KIND_LABELS) as SupplierLedgerRow['kind'][]).map((k) => (
            <SelectItem key={k} value={k}>{SUPPLIER_LEDGER_KIND_LABELS[k]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isLoading || !data ? (
        <Skeleton className='h-32' />
      ) : data.total === 0 ? (
        <p className='text-muted-foreground py-8 text-center text-sm'>Chưa có giao dịch công nợ</p>
      ) : (
        <div className='bg-background overflow-auto rounded-md border'>
          <table className='w-full text-sm'>
            <thead className='bg-muted/50 text-muted-foreground text-xs'>
              <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
                <th>Mã phiếu</th><th>Thời gian</th><th>Loại</th>
                <th className='!text-end'>Giá trị</th><th className='!text-end'>Nợ cần trả nhà cung cấp</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => {
                const cancelled = r.status === 'cancelled'
                return (
                  <tr key={`${r.kind}-${r.id}`} className={cn('border-t [&>td]:px-3 [&>td]:py-1.5', cancelled && 'text-muted-foreground')}>
                    <td>{codeCell(r)}</td>
                    <td>{beDebt && isAggregatedPaidRow(r) ? <BeMissing>{formatDocDateTime(r.at)}</BeMissing> : formatDocDateTime(r.at)}</td>
                    <td>
                      {beDebt && isAggregatedPaidRow(r) ? 'Đã trả (luỹ kế)' : SUPPLIER_LEDGER_KIND_LABELS[r.kind]}
                      {cancelled && <Badge variant='secondary' className='text-muted-foreground ms-2'>Đã hủy</Badge>}
                    </td>
                    <td className={cn('text-end tabular-nums', cancelled && 'line-through')}>{signed(r.amount)}</td>
                    <td className='text-end tabular-nums'>{money(r.balanceAfter)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
        <div className='flex items-center gap-2'>
          {data && data.total > 0 && (
            <>
              <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
              <Button variant='outline' size='sm' disabled={page >= last} onClick={() => setPage(page + 1)}>Sau</Button>
              <span className='text-muted-foreground'>Trang {page}/{last} · {data.total} giao dịch</span>
            </>
          )}
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button variant='outline' size='sm' onClick={exportFile}><FileDown className='size-4' /> Xuất file công nợ</Button>
          {canAdjust && (
            // Chế độ BE: không có chứng từ điều chỉnh nợ → khoá.
            <Button variant='outline' size='sm' disabled={beDebt} title={beDebt ? 'BE chưa hỗ trợ' : undefined} onClick={() => setAdjusting(true)}>
              <SlidersHorizontal className='size-4' /> Điều chỉnh
            </Button>
          )}
          {canWrite && canPay && (
            <Button size='sm' onClick={() => setPaying(true)}><Wallet className='size-4' /> Thanh toán</Button>
          )}
        </div>
      </div>
      <SupplierPaymentDialog open={paying} onOpenChange={setPaying} supplier={supplier} />
      <SupplierAdjustmentDialog open={adjusting} onOpenChange={setAdjusting} supplier={supplier} />
      <SupplierPaymentDetailDialog id={openPayment} onClose={() => setOpenPayment(null)} />
      <SupplierAdjustmentDetailDialog id={openAdjustment} onClose={() => setOpenAdjustment(null)} />
    </div>
  )
}
