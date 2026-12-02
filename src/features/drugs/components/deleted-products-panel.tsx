import { useState } from 'react'
import { toast } from 'sonner'
import {
  useDeletedProductsPage,
  useRestoreProduct,
  type BeDeletedProduct,
} from '@/api/hooks/use-products-be'
import { formatDateTime } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'

const PAGE_SIZE = 15

/** Lỗi BE khi khôi phục hàng (19/11) → câu dễ hiểu; còn lại hiện nguyên message. */
const RESTORE_ERROR: Record<string, string> = {
  NOT_FOUND: 'Hàng này không ở trạng thái đã xoá',
  INVALID_DOCUMENT_STATE:
    'Không xác định được đơn vị bán của hàng này — hãy tạo hàng mới',
  DUPLICATE_CODE:
    'Đã có hàng khác cùng thuốc và quy cách — không khôi phục được',
  INVALID_REFERENCE:
    'Thuốc liên kết đã ngừng hoặc bị xoá khỏi danh mục — không khôi phục được',
}

/**
 * Tab "Đã xoá" của Danh sách hàng hoá (BE 19/11): xoá hàng nhả mã vạch, mã hàng giữ nguyên. Khôi phục xong mã vạch
 * trống → nhắc nhập lại ở form sửa.
 */
export function DeletedProductsPanel() {
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<BeDeletedProduct | null>(null)
  const { data, isLoading, error } = useDeletedProductsPage({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
  })
  const restore = useRestoreProduct()
  const totalPages = data?.totalPages ?? 0

  const doRestore = async () => {
    if (!target) return
    try {
      await restore.mutateAsync(target.id)
      toast.success(`Đã khôi phục ${target.code} · ${target.name}`, {
        description:
          'Mã vạch đã bị nhả khi xoá — mở hàng ở tab Hàng hoá và nhập lại mã vạch nếu cần.',
      })
      setTarget(null)
    } catch (err) {
      const api = getApiError(err)
      toast.error(
        (api && RESTORE_ERROR[api.code]) ??
          api?.message ??
          'Không khôi phục được'
      )
    }
  }

  if (error) {
    return (
      <p className='text-sm text-destructive'>
        {getApiError(error)?.message ?? 'Không tải được hàng đã xoá'}
      </p>
    )
  }

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      <Input
        className='h-8 max-w-xs'
        placeholder='Tìm theo mã, tên hàng'
        value={input}
        onChange={(e) => {
          setInput(e.target.value)
          setPage(1)
        }}
      />
      <div className='min-h-0 flex-1 overflow-auto rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mã hàng</TableHead>
              <TableHead>Tên hàng</TableHead>
              <TableHead>Nhóm hàng</TableHead>
              <TableHead>Xoá lúc</TableHead>
              <TableHead className='w-28' />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Skeleton className='h-16 w-full' />
                </TableCell>
              </TableRow>
            ) : !data || data.hits.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className='h-24 text-center text-muted-foreground'
                >
                  {search
                    ? 'Không tìm thấy hàng đã xoá nào khớp'
                    : 'Chưa có hàng hoá nào bị xoá'}
                </TableCell>
              </TableRow>
            ) : (
              data.hits.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className='font-mono text-xs'>{p.code}</TableCell>
                  <TableCell className='font-medium'>{p.name}</TableCell>
                  <TableCell>{p.category?.name ?? '—'}</TableCell>
                  <TableCell>
                    {p.updatedAt ? formatDateTime(p.updatedAt) : '—'}
                  </TableCell>
                  <TableCell className='text-end'>
                    <Button
                      size='sm'
                      variant='outline'
                      onClick={() => setTarget(p)}
                    >
                      Khôi phục
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {totalPages > 1 && (
        <div className='flex items-center justify-end gap-2 text-sm'>
          <Button
            size='sm'
            variant='outline'
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Trước
          </Button>
          <span className='text-muted-foreground whitespace-nowrap'>
            Trang {page} / {totalPages}
          </span>
          <Button
            size='sm'
            variant='outline'
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(o) => !o && !restore.isPending && setTarget(null)}
        isLoading={restore.isPending}
        title={`Khôi phục ${target?.code ?? ''}?`}
        desc={`"${target?.name ?? ''}" quay lại danh sách hàng hoá với mã cũ. Mã vạch để trống — nhập lại sau khi khôi phục.`}
        confirmText='Khôi phục'
        handleConfirm={doRestore}
      />
    </div>
  )
}
