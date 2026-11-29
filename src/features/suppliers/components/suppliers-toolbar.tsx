import { useState } from 'react'
import type { Table } from '@tanstack/react-table'
import { FileDown, Plus } from 'lucide-react'
import { toast } from 'sonner'
import type { SupplierListItem } from '@/api/contract'
import { fetchAllSuppliers, type SupplierListParams } from '@/api/hooks/use-suppliers'
import { useCan, useCanSeeCost } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { SupplierFormDialog } from './supplier-form-dialog'
import { SuppliersBulkActions } from './suppliers-bulk-actions'
import { downloadSuppliersCsv } from './suppliers-export'
import { SuppliersSearchBox } from './suppliers-search-box'

/** Ô tìm (kèm tìm nâng cao) · + Nhà cung cấp · Xuất file · Ẩn hiện cột — như KiotViet. */
export function SuppliersToolbar({ table, params }: { table: Table<SupplierListItem>; params: SupplierListParams }) {
  const canCreate = useCan('supplier:create')
  const canSeeDebt = useCan('supplier-debt:read')
  const seeCost = useCanSeeCost()
  const [creating, setCreating] = useState(false)
  const [exporting, setExporting] = useState(false)

  const selected = table.getSelectedRowModel().rows.map((r) => r.original)

  const exportFile = async () => {
    setExporting(true)
    try {
      downloadSuppliersCsv(await fetchAllSuppliers(params), canSeeDebt, seeCost)
    } catch {
      toast.error('Không xuất được file, thử lại sau')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <SuppliersSearchBox />
      {selected.length > 0 && <SuppliersBulkActions selected={selected} onDone={() => table.resetRowSelection()} />}
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {canCreate && (
          <Button data-tour='suppliers-add' size='sm' onClick={() => setCreating(true)}>
            <Plus className='size-4' /> Nhà cung cấp
          </Button>
        )}
        <Button data-tour='suppliers-export' variant='outline' size='sm' disabled={exporting} onClick={exportFile}>
          <FileDown className='size-4' /> Xuất file
        </Button>
        <DataTableViewOptions table={table} />
      </div>
      <SupplierFormDialog open={creating} onOpenChange={setCreating} />
    </div>
  )
}
