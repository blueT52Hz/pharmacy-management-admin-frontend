import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { ChatbotStats } from '../api/chatbot-stats-api'
import { formatTokens, formatUsd } from '../lib/format-chatbot-stats'

export function ChatbotStatsUserTable({ rows }: { rows: ChatbotStats['byUser'] }) {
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
                <TableHead className='text-end'>Cuộc</TableHead>
                <TableHead className='text-end'>Câu hỏi</TableHead>
                <TableHead className='text-end'>Token vào / ra</TableHead>
                <TableHead className='text-end'>USD</TableHead>
                <TableHead className='text-end'>👍</TableHead>
                <TableHead className='text-end'>👎</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.userId}>
                  <TableCell>{row.fullName}</TableCell>
                  <TableCell className='text-end tabular-nums'>{row.conversations}</TableCell>
                  <TableCell className='text-end tabular-nums'>{row.questions}</TableCell>
                  <TableCell className='text-end tabular-nums'>
                    {formatTokens(row.inputTokens)} / {formatTokens(row.outputTokens)}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{formatUsd(row.costUsd)}</TableCell>
                  <TableCell className='text-end tabular-nums'>{row.ratingUp}</TableCell>
                  <TableCell className='text-end tabular-nums'>{row.ratingDown}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
