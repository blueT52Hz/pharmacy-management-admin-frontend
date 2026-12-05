import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatIsoDate } from '@/lib/format-display'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { ChatbotStats } from '../api/chatbot-stats-api'
import { formatTokens, formatUsd } from '../lib/format-chatbot-stats'

type Metric = 'cost' | 'tokens'

export function ChatbotStatsDailyChart({ daily }: { daily: ChatbotStats['daily'] }) {
  const [metric, setMetric] = useState<Metric>('cost')
  const format = metric === 'cost' ? formatUsd : formatTokens
  const hasData = daily.some((d) => d.costUsd > 0 || d.inputTokens > 0 || d.outputTokens > 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Theo ngày</CardTitle>
        <CardAction>
          <Tabs value={metric} onValueChange={(v) => setMetric(v as Metric)}>
            <TabsList>
              <TabsTrigger value='cost'>Chi phí</TabsTrigger>
              <TabsTrigger value='tokens'>Token</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      <CardContent className='ps-2'>
        {!hasData ? (
          <p className='text-muted-foreground py-16 text-center text-sm'>Không có dữ liệu trong khoảng này</p>
        ) : (
          <ResponsiveContainer width='100%' height={280}>
            <BarChart data={daily}>
              <CartesianGrid vertical={false} strokeDasharray='3 3' />
              <XAxis dataKey='date' fontSize={12} tickFormatter={(d: string) => `${d.slice(8)}/${d.slice(5, 7)}`} />
              <YAxis fontSize={12} width={80} tickFormatter={(v: number) => format(v)} />
              <Tooltip
                formatter={(value) => format(Number(value))}
                labelFormatter={(date) => formatIsoDate(String(date))}
                contentStyle={{ background: 'var(--popover)', borderColor: 'var(--border)' }}
              />
              {metric === 'cost' ? (
                <Bar dataKey='costUsd' name='Chi phí' fill='var(--primary)' radius={[4, 4, 0, 0]} />
              ) : (
                <>
                  <Legend />
                  <Bar dataKey='inputTokens' name='Token vào' fill='var(--chart-1)' radius={[4, 4, 0, 0]} />
                  <Bar dataKey='outputTokens' name='Token ra' fill='var(--chart-2)' radius={[4, 4, 0, 0]} />
                </>
              )}
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
