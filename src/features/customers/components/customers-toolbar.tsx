import { useState } from 'react'
import type { Table } from '@tanstack/react-table'
import { FileDown, Plus } from 'lucide-react'
import { toast } from 'sonner'
import type { CustomerListItem } from '@/api/contract'
import { fetchCustomerListAll, type CustomerListParams } from '@/api/hooks/use-customers'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { CustomerFormDialog } from './customer-form-dialog'
import { CustomersBulkActions } from './customers-bulk-actions'
import { downloadCustomersCsv } from './customers-export'
import { CustomersSearchBox } from './customers-search-box'

/** Ô tìm · + Khách hàng · Xuất file · Ẩn hiện cột — như KiotViet. */
export function CustomersToolbar({ table, params }: { table: Table<CustomerListItem>; params: CustomerListParams }) {
  const canCreate = useCan('customer:create')
  const canSeeDebt = useCan('customer-debt:read')
  const byBranch = useStoreSettings().settings.customerByBranch
  const [creating, setCreating] = useState(false)
  const [exporting, setExporting] = useState(false)

  const selected = table.getSelectedRowModel().rows.map((r) => r.original)

  const exportFile = async () => {
    setExporting(true)
    try {
      downloadCustomersCsv(await fetchCustomerListAll(params), canSeeDebt, byBranch)
    } catch {
      toast.error('Không xuất được file, thử lại sau')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <CustomersSearchBox />
      {selected.length > 0 && <CustomersBulkActions selected={selected} onDone={() => table.resetRowSelection()} />}
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {canCreate && (
          <Button size='sm' data-tour='customers-add' onClick={() => setCreating(true)}>
            <Plus className='size-4' /> Khách hàng
          </Button>
        )}
        <Button variant='outline' size='sm' data-tour='customers-export' disabled={exporting} onClick={exportFile}>
          <FileDown className='size-4' /> Xuất file
        </Button>
        <DataTableViewOptions table={table} />
      </div>
      <CustomerFormDialog open={creating} onOpenChange={setCreating} />
    </div>
  )
}
