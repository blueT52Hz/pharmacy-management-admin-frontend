import { useEffect, useState } from 'react'
import type { Table } from '@tanstack/react-table'
import { FileDown, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { SupplierListItem } from '@/api/contract'
import { fetchAllSuppliers, type SupplierListParams } from '@/api/hooks/use-suppliers'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { SupplierFormDialog } from './supplier-form-dialog'
import { downloadSuppliersCsv } from './suppliers-export'
import { useSuppliersSearch } from './use-suppliers-search'

/** Ô tìm "Theo mã, tên, số điện thoại" · + Nhà cung cấp · Xuất file · Ẩn hiện cột — như KiotViet. */
export function SuppliersToolbar({ table, params }: { table: Table<SupplierListItem>; params: SupplierListParams }) {
  const canCreate = useCan('supplier:create')
  const canSeeDebt = useCan('supplier_debt:view')
  const { search, patch } = useSuppliersSearch()
  const [text, setText] = useState(search.q ?? '')
  const q = useDebouncedValue(text.trim(), 300)
  const [creating, setCreating] = useState(false)
  const [exporting, setExporting] = useState(false)
  // Gõ xong mới ghi URL (debounce) — tránh mỗi phím một lần gọi API.
  useEffect(() => {
    if ((search.q ?? '') !== q) patch({ q: q || undefined })
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  // Ô tìm đổi từ ngoài (back/forward) → hiện đúng giá trị mới.
  useEffect(() => {
    if ((search.q ?? '') !== q) setText(search.q ?? '')
  }, [search.q]) // eslint-disable-line react-hooks/exhaustive-deps

  const exportFile = async () => {
    setExporting(true)
    try {
      downloadSuppliersCsv(await fetchAllSuppliers(params), canSeeDebt)
    } catch {
      toast.error('Không xuất được file, thử lại sau')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <div className='relative w-full max-w-md'>
        <Search className='text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
        <Input
          className='h-8 ps-8'
          placeholder='Theo mã, tên, số điện thoại'
          aria-label='Tìm nhà cung cấp theo mã, tên, số điện thoại'
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {canCreate && (
          <Button size='sm' onClick={() => setCreating(true)}>
            <Plus className='size-4' /> Nhà cung cấp
          </Button>
        )}
        <Button variant='outline' size='sm' disabled={exporting} onClick={exportFile}>
          <FileDown className='size-4' /> Xuất file
        </Button>
        <DataTableViewOptions table={table} />
      </div>
      <SupplierFormDialog open={creating} onOpenChange={setCreating} />
    </div>
  )
}
