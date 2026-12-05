import { useState } from 'react'
import { useNationalUnits } from '@/api/hooks/use-units'
import { formatDateTime } from '@/lib/format-display'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DrugSyncLauncher } from '@/features/drug-sync/components/drug-sync-launcher'

/**
 * Tab "Đơn vị CSDL Dược" (chỉ đọc): danh mục đơn vị quốc gia, đơn vị nội bộ đã ghép mã, số thuốc dùng. Ghép mã làm ở
 * tab "Đơn vị tính" (cột "Mã CSDL Dược"). SUPER_ADMIN (`drug:sync`) có nút đồng bộ đơn vị.
 */
export function NationalUnitsTab() {
  const [search, setSearch] = useState('')
  const [unmappedOnly, setUnmappedOnly] = useState(false)
  const [includeInactive, setIncludeInactive] = useState(false)
  const { data, isLoading, error } = useNationalUnits(includeInactive)

  const keyword = search.trim().toLowerCase()
  const rows = (data ?? []).filter(
    (u) =>
      (!unmappedOnly || u.mappedUnits.length === 0) &&
      (!keyword || u.code.toLowerCase().includes(keyword) || u.name.toLowerCase().includes(keyword))
  )

  if (error) {
    return isForbiddenError(error) ? (
      <ForbiddenNotice what='danh mục đơn vị CSDL Dược' />
    ) : (
      <Alert variant='destructive'>
        <AlertTitle>Không tải được danh mục đơn vị CSDL Dược</AlertTitle>
        <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center gap-3'>
        <Input
          aria-label='Tìm đơn vị CSDL Dược'
          placeholder='Tìm mã hoặc tên...'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className='h-8 w-64'
        />
        <label className='flex items-center gap-2 text-sm'>
          <Checkbox checked={unmappedOnly} onCheckedChange={(v) => setUnmappedOnly(v === true)} />
          Chưa ghép đơn vị nội bộ
        </label>
        <label className='flex items-center gap-2 text-sm'>
          <Checkbox checked={includeInactive} onCheckedChange={(v) => setIncludeInactive(v === true)} />
          Hiện cả đơn vị ngừng hiệu lực
        </label>
        <div className='ms-auto flex items-center gap-2'>
          <DrugSyncLauncher target='UNITS' label='Đồng bộ đơn vị' />
        </div>
      </div>
      <div className='overflow-x-auto rounded-md border'>
        <Table className='min-w-3xl'>
          <TableHeader>
            <TableRow>
              <TableHead>Mã</TableHead>
              <TableHead>Tên đơn vị</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Đơn vị nội bộ đã ghép</TableHead>
              <TableHead className='text-end'>Số thuốc</TableHead>
              <TableHead>Đồng bộ lúc</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className='h-24 text-center'>Không có đơn vị CSDL Dược nào khớp</TableCell>
              </TableRow>
            ) : (
              rows.map((u) => (
                <TableRow key={u.code}>
                  <TableCell className='font-mono text-sm'>{u.code}</TableCell>
                  <TableCell className='font-medium'>{u.name}</TableCell>
                  <TableCell>
                    {u.isActive ? (
                      <Badge variant='outline' className='border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'>
                        Hiệu lực
                      </Badge>
                    ) : (
                      <Badge variant='outline' className='text-muted-foreground'>Ngừng hiệu lực</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {u.mappedUnits.length === 0 ? (
                      <span className='text-muted-foreground'>Chưa ghép</span>
                    ) : (
                      u.mappedUnits.map((m) => m.name).join(', ')
                    )}
                  </TableCell>
                  <TableCell className='text-end tabular-nums'>{u.drugCount.toLocaleString('vi-VN')}</TableCell>
                  <TableCell className='whitespace-nowrap tabular-nums'>{u.syncedAt ? formatDateTime(u.syncedAt) : '-'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
