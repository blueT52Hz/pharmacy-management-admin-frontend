import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { OcrStats } from '../api/ocr-stats-api'
import { formatCount, formatTokens, formatUsd } from '../lib/format-ocr-stats'

export function OcrStatsUserTable({ rows }: { rows: OcrStats['byUser'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Theo nhân viên</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className='text-muted-foreground py-6 text-center text-sm'>Không có dữ liệu trong khoảng này</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nhân viên</TableHead>
                <TableHead className='text-end'>Lượt OCR + LLM</TableHead>
                <TableHead className='text-end'>Tổng ảnh</TableHead>
                <TableHead className='text-end'>Request Vision free</TableHead>
                <TableHead className='text-end'>Request Vision tính phí</TableHead>
                <TableHead className='text-end'>Token vào / ra</TableHead>
                <TableHead className='text-end'>USD</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.userId}>
                  <TableCell>{row.fullName}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatCount(row.calls)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatCount(row.images)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatCount(row.freeImages)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatCount(row.paidImages)}</TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {formatTokens(row.inputTokens)} / {formatTokens(row.outputTokens)}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{formatUsd(row.costUsd)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
