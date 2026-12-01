import { useState } from 'react'
import { ChevronLeft, ChevronRight, Info, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { KIND_LABELS, useDeleteOrphanNote, useOrphanNotes, type OrphanNote } from '@/api/hooks/use-interaction-catalog'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ClampText } from './clamp-text'

const PAGE_SIZE = 20

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/**
 * Ghi chú không còn dòng gốc: dòng nguồn của ghi chú không còn (dữ liệu nạp lại đã bỏ dòng, đổi tên bệnh/thức ăn hoặc đổi mã).
 * Ghi chú không tự mất nên nằm ở đây để quản trị đọc lại nội dung, chép sang dòng mới nếu cần rồi xoá.
 */
export function OrphanNotesTable() {
  const [page, setPage] = useState(1)
  const { data, isLoading, isPlaceholderData, error } = useOrphanNotes(page, PAGE_SIZE)
  const del = useDeleteOrphanNote()
  const [pendingId, setPendingId] = useState<string | null>(null)
  const rows = data?.hits ?? []
  const totalPages = data?.totalPages ?? 0
  const shownPage = data?.page ?? page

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
    <div className='space-y-3'>
      <div className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
        <Info className='mt-0.5 size-4 shrink-0' />
        <p>
          Các ghi chú dưới đây không còn dòng dữ liệu gốc (dữ liệu tương tác đã được nạp lại và bỏ hoặc đổi dòng đó). Ghi
          chú không bị mất khi nạp lại; hãy đọc, chép sang dòng mới nếu cần rồi xoá.
        </p>
      </div>

      {error ? (
        <Alert variant='destructive'>
          <AlertTitle>Không tải được ghi chú không còn dòng gốc</AlertTitle>
          <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
        </Alert>
      ) : (
        <div className='overflow-x-auto rounded-md border'>
          <Table>
            <TableHeader>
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
                    Mọi ghi chú đều còn dòng gốc.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((n) => (
                  <TableRow key={n.id} className='align-top'>
                    <TableCell>{KIND_LABELS[n.kind] ?? n.kind}</TableCell>
                    <TableCell className='font-mono text-xs break-all'>{n.refKey.split('|').join(' | ')}</TableCell>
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

      {totalPages > 1 && (
        <div className='flex items-center justify-end gap-2'>
          <span className='text-muted-foreground text-sm'>Trang {shownPage}/{totalPages}</span>
          <Button variant='outline' size='icon' className='size-8' aria-label='Trang trước' disabled={isPlaceholderData || shownPage <= 1} onClick={() => setPage(shownPage - 1)}>
            <ChevronLeft className='size-4' />
          </Button>
          <Button variant='outline' size='icon' className='size-8' aria-label='Trang sau' disabled={isPlaceholderData || shownPage >= totalPages} onClick={() => setPage(shownPage + 1)}>
            <ChevronRight className='size-4' />
          </Button>
        </div>
      )}
    </div>
  )
}
