import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { OcrStats } from '../api/ocr-stats-api'
import { formatCount, formatTokens, formatUsd } from '../lib/format-ocr-stats'

const KIND_LABELS = { ocr: 'Đọc ảnh', llm: 'Trích xuất' } as const

export function OcrStatsModelTable({ rows }: { rows: OcrStats['byModel'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Theo model / engine</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className='text-muted-foreground py-6 text-center text-sm'>Không có dữ liệu trong khoảng này</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Model / engine</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead className='text-end'>Lượt</TableHead>
                <TableHead className='text-end'>Request Vision (free / phí)</TableHead>
                <TableHead className='text-end'>Token vào / ra</TableHead>
                <TableHead className='text-end'>USD</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={`${row.kind}:${row.label}`}>
                  <TableCell>{row.label}</TableCell>
                  <TableCell>{KIND_LABELS[row.kind]}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatCount(row.calls)}</TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {row.kind !== 'ocr'
                      ? '—'
                      : row.label === 'Google Cloud Vision'
                        ? `${formatCount(row.freeImages)} / ${formatCount(row.paidImages)}`
                        : formatCount(row.images)}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {row.kind === 'llm'
                      ? `${formatTokens(row.inputTokens)} / ${formatTokens(row.outputTokens)}`
                      : '—'}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {row.kind === 'llm' && row.unpricedCalls === row.calls && row.calls > 0
                      ? 'Không rõ giá'
                      : formatUsd(row.costUsd)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
