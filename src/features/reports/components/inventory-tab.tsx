import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { isRealDomain } from '@/api/real-domains'
import { useInventoryReport } from '@/api/hooks/use-reports'
import { EXPIRY_LABELS, type ExpiryStatus } from '@/lib/expiry'
import { formatMoney } from '@/lib/format-display'
import { KpiCard } from '@/components/kpi-card'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ReportQueryGate } from './report-query-gate'

const LEVELS: ExpiryStatus[] = ['expired', 'critical', 'warning', 'info', 'ok']

/** Màu cột theo mức hạn dùng, cùng sắc độ với EXPIRY_BADGE_CLASS. */
const LEVEL_FILL: Record<ExpiryStatus, string> = {
  expired: '#dc2626',
  critical: '#ef4444',
  warning: '#f59e0b',
  info: '#94a3b8',
  ok: '#10b981',
}

export function InventoryTab({ branchIds }: { branchIds?: string[] }) {
  const { data, isLoading, error } = useInventoryReport(branchIds)

  const chartData = data
    ? LEVELS.map((l) => ({ level: l, name: EXPIRY_LABELS[l], count: data.expirySummary[l] }))
    : []

  return (
    <ReportQueryGate isLoading={isLoading} error={error}>
      {data && (
        <div className='space-y-4'>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            <KpiCard label='Số lô đang có tồn' value={data.lotCount} />
            <KpiCard label='Số loại thuốc' value={data.drugCount} />
            <KpiCard
              label='Giá trị tồn ước tính'
              value={formatMoney(data.estimatedValue)}
              note={
                // BE (06/11): tồn × giá nhập của lô, tính cả lô cách ly/thu hồi (hàng còn trong kho), cache ≤ 60 giây.
                isRealDomain('report')
                  ? 'Tồn × giá nhập của từng lô, gồm cả lô đang cách ly hoặc thu hồi. Số liệu trễ tối đa 1 phút.'
                  : 'Ước tính theo giá nhập gần nhất của từng lô; lô chưa có phiếu nhập dùng giá bán.'
              }
            />
            <KpiCard
              label='Đang đi đường'
              value={data.inTransitQty}
              tone={data.inTransitQty > 0 ? 'text-blue-600 dark:text-blue-400' : ''}
              note='Đã trừ kho gửi, chưa cộng kho nhận (đơn vị gốc). Chưa nằm trong số lô và giá trị tồn ở trên.'
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Phân bố lô theo hạn dùng</CardTitle>
              <CardDescription>Số lô ở từng mức cảnh báo</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width='100%' height={260}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray='3 3' vertical={false} className='stroke-muted' />
                  <XAxis dataKey='name' stroke='#888888' fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke='#888888' fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
                  <Tooltip formatter={(v) => [Number(v), 'Số lô']} />
                  <Bar dataKey='count' radius={[4, 4, 0, 0]}>
                    {chartData.map((d) => (
                      <Cell key={d.level} fill={LEVEL_FILL[d.level]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Theo chi nhánh</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Chi nhánh</TableHead>
                    <TableHead className='text-end'>Số lô</TableHead>
                    <TableHead className='text-end'>Giá trị ước tính</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.byBranch.map((b) => (
                    <TableRow key={b.branchId}>
                      <TableCell>{b.branchName}</TableCell>
                      <TableCell className='text-end tabular-nums'>{b.lotCount}</TableCell>
                      <TableCell className='text-end tabular-nums'>{formatMoney(b.estimatedValue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </ReportQueryGate>
  )
}
