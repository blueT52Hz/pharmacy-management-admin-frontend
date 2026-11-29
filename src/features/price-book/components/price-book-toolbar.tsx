import { useState } from 'react'
import type { Table } from '@tanstack/react-table'
import { Calculator, FileDown, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { formulaNeedsBranch, type PriceBook, type PriceRow } from '@/api/contract'
import { fetchAllPriceRows, useApplyPriceBookFormula, type PriceRowsParams } from '@/api/hooks/use-price-books'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { ApplyFormulaConfirmDialog } from './apply-formula-confirm-dialog'
import { downloadPriceRowsCsv } from './price-book-export'
import { PriceProductPicker } from './price-product-picker'
import { usePriceBookSearch } from './use-price-book-search'

type Props = {
  table: Table<PriceRow>
  params: PriceRowsParams
  /** Các bảng riêng đang hiện cột. */
  books: PriceBook[]
  /** Tổng dòng đang lọc (mọi trang). */
  total: number
  onCreateBook: () => void
}

/** Ô chọn hàng "Theo mã, tên hàng" · + Bảng giá · Thêm theo công thức · Xuất file · Hiển thị cột. */
export function PriceBookToolbar({ table, params, books, total, onCreateBook }: Props) {
  const canEdit = useCan('price-book:update')
  const { search, patch } = usePriceBookSearch()

  const [exporting, setExporting] = useState(false)
  const exportAll = async () => {
    setExporting(true)
    try {
      const rows = await fetchAllPriceRows(params)
      if (rows.length === 0) toast.info('Không có dòng nào để xuất')
      else downloadPriceRowsCsv(rows, books)
    } catch {
      toast.error('Xuất file thất bại, vui lòng thử lại')
    } finally {
      setExporting(false)
    }
  }

  // "Thêm theo công thức" chỉ khi đúng 1 bảng riêng đang chọn và bảng có công thức.
  const target = books.length === 1 && books[0].formula ? books[0] : undefined
  const apply = useApplyPriceBookFormula()
  const [confirmOpen, setConfirmOpen] = useState(false)
  // D1: công thức theo giá vốn / giá nhập cuối cần chi nhánh (quản lý chi nhánh được BE tự gán chi nhánh mình).
  const needsBranch = formulaNeedsBranch(target?.formula) && !params.branchId
  const runApply = async () => {
    if (!target) return
    if (needsBranch) {
      toast.error('Công thức theo giá vốn / giá nhập cuối phải chọn chi nhánh trước khi áp')
      setConfirmOpen(false)
      return
    }
    try {
      const { count, skipped } = await apply.mutateAsync({ bookId: target.id, params })
      toast.success(
        skipped > 0
          ? `Đã áp giá cho ${count} dòng, bỏ qua ${skipped} dòng chưa có giá vốn`
          : `Đã thêm/cập nhật ${count} dòng vào "${target.name}"`
      )
    } catch (e) {
      // 1002: công thức theo giá vốn / giá nhập cuối mà chưa chọn chi nhánh (D1) — hiện nguyên message BE.
      toast.error(getApiError(e)?.message ?? 'Áp công thức thất bại')
    } finally {
      setConfirmOpen(false)
    }
  }

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <PriceProductPicker
        value={search.codes ?? []}
        onChange={(codes) => patch({ codes: codes.length ? codes : undefined })}
      />
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {canEdit && (
          <Button data-tour='price-book-add' size='sm' onClick={onCreateBook}>
            <Plus className='size-4' /> Bảng giá
          </Button>
        )}
        {canEdit && target && target.editable !== false && (
          <Button
            data-tour='price-book-formula'
            variant='outline'
            size='sm'
            onClick={() => setConfirmOpen(true)}
            disabled={needsBranch}
            title={needsBranch ? 'Công thức theo giá vốn / giá nhập cuối: chọn chi nhánh làm việc trước' : undefined}
          >
            <Calculator className='size-4' /> Thêm theo công thức
          </Button>
        )}
        {/* Xuất file lấy mọi dòng (pageSize lớn): BE chỉ cho người có price-book:update (D5), người khác 400. */}
        {canEdit && (
          <Button data-tour='price-book-export' variant='outline' size='sm' onClick={exportAll} disabled={exporting}>
            {exporting ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />} Xuất file
          </Button>
        )}
        <DataTableViewOptions table={table} />
      </div>
      <ApplyFormulaConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        description={`Tính giá theo công thức của "${target?.name}" cho ${total} dòng đang lọc và ghi vào bảng. Giá đã có trong bảng của các dòng này sẽ bị thay.`}
        busy={apply.isPending}
        onConfirm={runApply}
      />
    </div>
  )
}
