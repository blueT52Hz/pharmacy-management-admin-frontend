import type { LeafletImportItem, LeafletImportResult } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { LeafletPagedRegion } from '../leaflet-paged-region'
import { usePagedList } from '@/hooks/use-paged-list'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const STATUS: Record<LeafletImportItem['status'], { label: string; variant: 'default' | 'destructive' | 'secondary' }> = {
  CREATED: { label: 'Đã tạo', variant: 'default' },
  FAILED: { label: 'Lỗi', variant: 'destructive' },
  SKIPPED: { label: 'Bỏ qua', variant: 'secondary' },
}

const PAGE_SIZE = 10
const HEAD = 'bg-muted sticky top-0 z-10 shadow-[inset_0_-1px_0_var(--border)]'

/** Kết quả sau khi gửi: tóm tắt và bảng theo `items`. */
export function LeafletImportResultView({ result }: { result: LeafletImportResult }) {
  const paged = usePagedList(result.items, PAGE_SIZE)
  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      <p className='shrink-0 text-sm font-medium'>
        Đã tạo {result.created}, lỗi {result.failed}, bỏ qua {result.skipped}
      </p>
      {result.created > 0 && (
        <p className='text-muted-foreground shrink-0 text-xs'>
          Các bản nháp đang được đọc chữ, mở "Xem bản nháp" để đối chiếu, gán số đăng ký và duyệt từng thuốc.
        </p>
      )}
      <LeafletPagedRegion paged={paged} pageSize={PAGE_SIZE}>
        <Table containerClassName='overflow-visible'>
          <TableHeader>
            <TableRow>
              <TableHead className={HEAD}>Nguồn</TableHead>
              <TableHead className={HEAD}>Kết quả</TableHead>
              <TableHead className={HEAD}>Lý do</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.pageItems.map((item, i) => (
              <TableRow key={`${paged.offset + i}-${item.source}`}>
                <TableCell className='max-w-56 truncate' title={item.source}>{item.source}</TableCell>
                <TableCell><Badge variant={STATUS[item.status].variant}>{STATUS[item.status].label}</Badge></TableCell>
                <TableCell className='text-muted-foreground text-xs whitespace-normal'>{item.message ?? '-'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </LeafletPagedRegion>
    </div>
  )
}
