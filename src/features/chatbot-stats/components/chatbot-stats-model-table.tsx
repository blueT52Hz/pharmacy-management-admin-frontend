import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { ChatbotStats } from '../api/chatbot-stats-api'
import { formatTokens, formatUsd } from '../lib/format-chatbot-stats'

const KIND_LABELS = { llm: 'Trả lời', embedding: 'Embedding' } as const

export function ChatbotStatsModelTable({ rows }: { rows: ChatbotStats['byModel'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Theo model</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className='text-muted-foreground py-6 text-center text-sm'>Không có dữ liệu trong khoảng này</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Model</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead className='text-end'>Lời gọi</TableHead>
                <TableHead className='text-end'>Token vào</TableHead>
                <TableHead className='text-end'>Token ra</TableHead>
                <TableHead className='text-end'>USD</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={`${row.kind}:${row.model}`}>
                  <TableCell>{row.model}</TableCell>
                  <TableCell>{KIND_LABELS[row.kind]}</TableCell>
                  <TableCell className='text-end tabular-nums'>{row.calls}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatTokens(row.inputTokens)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{formatTokens(row.outputTokens)}</TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {row.unpricedCalls === row.calls ? 'Không rõ giá' : formatUsd(row.costUsd)}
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
