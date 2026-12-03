import { useState } from 'react'
import { Info, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { KIND_LABELS, useDeleteOrphanNote, useOrphanNotes, type OrphanNote } from '@/api/hooks/use-interaction-catalog'
import { getApiError } from '@/lib/get-api-error'
import { DataTablePagination, FIXED_TABLE_FRAME_CLASS, STICKY_TABLE_HEADER_CLASS } from '@/components/data-table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ClampText } from './clamp-text'
import { useServerPaginationTable } from './use-server-pagination-table'

const DEFAULT_PAGE_SIZE = 20

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/**
 * Ghi chú mất liên kết: dòng nguồn của ghi chú không còn (dữ liệu nạp lại đã bỏ dòng, đổi tên bệnh/thức ăn hoặc đổi mã).
 * Ghi chú không tự mất nên nằm ở đây để quản trị đọc lại nội dung, chép sang dòng mới nếu cần rồi xoá.
 */
export function OrphanNotesTable() {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const { data, isLoading, isPlaceholderData, error } = useOrphanNotes(page, pageSize)
  const del = useDeleteOrphanNote()
  const [pendingId, setPendingId] = useState<string | null>(null)
  const rows = data?.hits ?? []
  const shownPage = data?.page ?? page
  const paginationTable = useServerPaginationTable({
    page,
    pageSize,
    pageCount: data?.totalPages ?? 0,
    locked: isPlaceholderData,
    onChange: (nextPage, nextSize) => {
      setPage(nextPage)
      setPageSize(nextSize)
    },
  })

  const remove = async (note: OrphanNote) => {
    setPendingId(note.id)
    try {
      await del.mutateAsync(note)
      toast.success('Đã xoá ghi chú')
      // Xoá hết trang cuối thì lùi một trang để không đứng ở trang trống.
      if (rows.length === 1 && shownPage > 1) setPage(shownPage - 1)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Không xoá được ghi chú')
    } finally {
      setPendingId(null)
    }
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      <div className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
        <Info className='mt-0.5 size-4 shrink-0' />
        <p>
          Các ghi chú dưới đây không còn dòng dữ liệu gốc (dữ liệu tương tác đã được nạp lại và bỏ hoặc đổi dòng đó). Ghi
          chú không bị mất khi nạp lại; hãy đọc, chép sang dòng mới nếu cần rồi xoá.
        </p>
      </div>

      {error ? (
        <Alert variant='destructive'>
          <AlertTitle>Không tải được ghi chú mất liên kết</AlertTitle>
          <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
        </Alert>
      ) : (
        <div className={FIXED_TABLE_FRAME_CLASS}>
          <Table containerClassName='h-full overflow-auto'>
            <TableHeader className={STICKY_TABLE_HEADER_CLASS}>
              <TableRow>
                <TableHead>Loại</TableHead>
                <TableHead>Dòng gốc (khoá)</TableHead>
                <TableHead className='min-w-64'>Ghi chú</TableHead>
                <TableHead>Sửa lần cuối</TableHead>
                <TableHead className='w-12' />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5}><Skeleton className='h-6 w-full' /></TableCell>
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='text-muted-foreground h-24 text-center'>
                    Không có ghi chú nào mất liên kết.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((n) => (
                  <TableRow key={n.id} className='align-top'>
                    <TableCell>{KIND_LABELS[n.kind] ?? n.kind}</TableCell>
                    <TableCell className='font-mono text-xs break-all whitespace-normal'>{n.refKey.split('|').join(' | ')}</TableCell>
                    <TableCell><ClampText text={n.content} /></TableCell>
                    <TableCell className='text-sm whitespace-nowrap'>
                      {n.updatedByName}
                      <div className='text-muted-foreground text-xs'>{formatDateTime(n.updatedAt)}</div>
                    </TableCell>
                    <TableCell>
                      <Button variant='ghost' size='icon' className='size-8' aria-label='Xoá ghi chú' disabled={pendingId !== null} onClick={() => void remove(n)}>
                        {pendingId === n.id ? <Loader2 className='size-4 animate-spin' /> : <Trash2 className='size-4' />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <DataTablePagination table={paginationTable} className='mt-auto' />
    </div>
  )
}
