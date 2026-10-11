import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SalesReport } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'

/** 2026-10-02 -> 02/10. Cắt chuỗi, không qua Date (tránh lệch múi giờ). */
const shortDate = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

/** 1.500.000 -> 1,5tr; 20.000 -> 20k. Trục Y hẹp nên viết gọn. */
const compactMoney = (v: number) =>
  v >= 1_000_000
    ? `${+(v / 1_000_000).toFixed(1)}tr`
    : v >= 1_000
      ? `${Math.round(v / 1_000)}k`
      : `${v}`

/** Biểu đồ doanh thu theo ngày; dùng ở tổng quan và báo cáo. `daily` đã điền đủ ngày 0 đồng. */
export function RevenueAreaChart({
  daily,
  height = 300,
}: {
  daily: SalesReport['daily']
  height?: number
}) {
  return (
    <ResponsiveContainer width='100%' height={height}>
      <AreaChart data={daily}>
        <CartesianGrid
          strokeDasharray='3 3'
          vertical={false}
          className='stroke-muted'
        />
        <XAxis
          dataKey='date'
          tickFormatter={shortDate}
          stroke='#888888'
          fontSize={12}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
        />
        <YAxis
          stroke='#888888'
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={compactMoney}
          width={48}
        />
        <Tooltip
          labelFormatter={(label) => shortDate(String(label))}
          formatter={(value) => [formatMoney(Number(value)), 'Doanh thu']}
        />
        <Area
          type='monotone'
          dataKey='revenue'
          stroke='currentColor'
          className='text-primary'
          fill='currentColor'
          fillOpacity={0.15}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
