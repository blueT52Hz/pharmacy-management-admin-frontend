import { useMemo, useState } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { DqgMappingRow } from '@/api/contract'
import { useDqgMappings, useDqgStatus } from '@/api/hooks/use-dqg'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { useCan } from '@/hooks/use-can'
import { formatDateTime } from '@/features/dqg-queue/components/dqg-queue-columns'
import { Button } from '@/components/ui/button'
import { ClientTableToolbar, SimpleDataTable } from '@/components/data-table'
import { DqgSyncMasterButton } from './dqg-sync-master-button'
import { dqgMappingColumns } from './dqg-mapping-columns'
import { DqgMappingSheet } from './dqg-mapping-sheet'

const EMPTY_ROWS: DqgMappingRow[] = []

const globalFilterFn = createTextGlobalFilter<DqgMappingRow>((r) => [
  r.drugCode,
  r.drugName,
  r.genericName,
  r.registrationNumber,
])

export function DqgMappingTable() {
  // Mặc định chỉ hiện thuốc chưa ghép đủ: đó là việc cần làm.
  const [onlyUnmapped, setOnlyUnmapped] = useState(true)
  const [selectedId, setSelectedId] = useState<string>()
  const canEdit = useCan('dqg:write')

  const { data, isLoading } = useDqgMappings({ onlyUnmapped })
  const { data: status } = useDqgStatus()

  const columns = useMemo(
    () => dqgMappingColumns((r) => setSelectedId(r.drugId), canEdit),
    [canEdit]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? EMPTY_ROWS,
    columns,
    globalFilterFn,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const selected = data?.find((r) => r.drugId === selectedId)
  const unmapped = status?.unmappedDrugCount

  return (
    <>
      {unmapped !== undefined && (
        <p data-tour='dqg-mapping-summary' className='text-sm'>
          {unmapped > 0 ? (
            <>
              <strong>{unmapped}</strong> thuốc chưa ghép mã đầy đủ. Khi gửi chứng từ
              lên CSDL Dược Quốc gia, các dòng thuốc này sẽ bị bỏ qua (các dòng khác vẫn gửi).
            </>
          ) : (
            'Tất cả thuốc đã ghép mã đầy đủ.'
          )}
          {status?.masterDataSyncedAt && (
            <span className='text-muted-foreground'>
              {' '}Danh mục quốc gia đồng bộ lúc {formatDateTime(status.masterDataSyncedAt)}.
            </span>
          )}
        </p>
      )}
      <SimpleDataTable
        table={table}
        columnCount={columns.length}
        isLoading={isLoading}
        emptyText={
          onlyUnmapped
            ? 'Không có thuốc nào cần ghép mã (hoặc không khớp tìm kiếm)'
            : 'Không tìm thấy thuốc nào'
        }
        toolbar={
          <div className='flex flex-wrap items-center gap-2'>
            <div className='min-w-0 flex-1'>
              <ClientTableToolbar
                table={table}
                placeholder='Tìm theo mã, tên, hoạt chất, số đăng ký...'
              />
            </div>
            {canEdit && <DqgSyncMasterButton />}
            <Button
              data-tour='dqg-mapping-only-unmapped'
              variant='outline'
              size='sm'
              className='h-8'
              onClick={() => setOnlyUnmapped((v) => !v)}
            >
              {onlyUnmapped ? 'Bỏ lọc: xem tất cả thuốc' : 'Chỉ hiện thuốc chưa ghép đủ'}
            </Button>
          </div>
        }
      />
      {selected && (
        <DqgMappingSheet
          key={selected.drugId}
          row={selected}
          canEdit={canEdit}
          onOpenChange={(open) => !open && setSelectedId(undefined)}
        />
      )}
    </>
  )
}
