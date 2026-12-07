import { useState } from 'react'
import { Download } from 'lucide-react'
import type { LeafletTextImportResult, LeafletTextImportStatus } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { buildUnimportedReportCsv, downloadBlob } from './leaflet-text-import-csv-files'

type Variant = 'default' | 'destructive' | 'secondary' | 'outline'

const statusLabel = (status: LeafletTextImportStatus, dryRun: boolean): { label: string; variant: Variant } => {
  switch (status) {
    case 'CREATED': return { label: dryRun ? 'Sẽ tạo' : 'Đã tạo', variant: 'default' }
    case 'UNCHANGED': return { label: 'Không đổi', variant: 'secondary' }
    case 'NOT_FOUND': return { label: 'Không tìm thấy thuốc', variant: 'outline' }
    case 'AMBIGUOUS': return { label: 'Khớp nhiều thuốc', variant: 'outline' }
    case 'INVALID': return { label: 'Dữ liệu sai', variant: 'destructive' }
    case 'DUPLICATE_IN_FILE': return { label: 'Trùng trong file', variant: 'outline' }
    case 'SKIPPED': return { label: 'Bỏ qua', variant: 'secondary' }
    case 'FAILED': return { label: 'Lỗi', variant: 'destructive' }
  }
}

/** Kết quả chạy thử hoặc nhập thật: tóm tắt, lọc theo trạng thái, bảng chi tiết, tải báo cáo các dòng chưa nhập. */
export function LeafletTextImportResultView({ result }: { result: LeafletTextImportResult }) {
  const [filter, setFilter] = useState<LeafletTextImportStatus | null>(null)
  const counts: [LeafletTextImportStatus, number][] = [
    ['CREATED', result.created], ['UNCHANGED', result.unchanged], ['NOT_FOUND', result.notFound],
    ['AMBIGUOUS', result.ambiguous], ['INVALID', result.invalid], ['DUPLICATE_IN_FILE', result.duplicate],
    ['SKIPPED', result.skipped], ['FAILED', result.failed],
  ]
  const items = filter ? result.items.filter((item) => item.status === filter) : result.items
  const hasUnimported = result.items.some((item) => item.status !== 'CREATED' && item.status !== 'UNCHANGED')

  return (
    <div className='space-y-3'>
      <p className='text-sm font-medium'>
        {result.dryRun ? 'Kiểm tra trước (chưa ghi gì): ' : 'Đã nhập: '}
        {result.total} dòng
      </p>
      <div className='flex flex-wrap gap-1.5'>
        {counts.filter(([, n]) => n > 0).map(([status, n]) => (
          <Button
            key={status}
            size='sm'
            variant={filter === status ? 'default' : 'outline'}
            onClick={() => setFilter(filter === status ? null : status)}
          >
            {statusLabel(status, result.dryRun).label}: {n}
          </Button>
        ))}
        {hasUnimported && (
          <Button
            size='sm'
            variant='ghost'
            onClick={() => downloadBlob(buildUnimportedReportCsv(result), 'hdsd-chua-nhap.csv')}
          >
            <Download className='size-4' /> Tải báo cáo các dòng chưa nhập
          </Button>
        )}
      </div>
      <div className='max-h-72 overflow-auto rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nguồn</TableHead>
              <TableHead>Số đăng ký</TableHead>
              <TableHead>Kết quả</TableHead>
              <TableHead>Lý do</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, i) => {
              const status = statusLabel(item.status, result.dryRun)
              return (
                <TableRow key={`${i}-${item.source}`}>
                  <TableCell className='max-w-48 truncate' title={item.source}>{item.source}</TableCell>
                  <TableCell className='tabular-nums'>{item.registrationNumber}</TableCell>
                  <TableCell><Badge variant={status.variant}>{status.label}</Badge></TableCell>
                  <TableCell className='text-muted-foreground text-xs whitespace-normal'>
                    {item.message ?? (item.drugCode ? `Thuốc ${item.drugCode}` : '-')}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
