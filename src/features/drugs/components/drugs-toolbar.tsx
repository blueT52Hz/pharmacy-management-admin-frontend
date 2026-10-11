import { useEffect, useState } from 'react'
import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import {
  DOSAGE_FORM_LABELS,
  type DrugWithUnits,
} from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableFacetedFilter } from '@/components/data-table/faceted-filter'
import { DataTableViewOptions } from '@/components/data-table/view-options'

const STATUS_OPTIONS = [
  { label: 'Đang kinh doanh', value: 'active' },
  { label: 'Ngừng kinh doanh', value: 'inactive' },
]

const DOSAGE_OPTIONS = Object.entries(DOSAGE_FORM_LABELS).map(
  ([value, label]) => ({ value, label })
)

type Props = { table: Table<DrugWithUnits> }

/**
 * Toolbar riêng thay vì DataTableToolbar dùng chung: ô tìm kiếm cần debounce
 * 300ms vì mỗi lần gõ đều đổi URL và gọi lại API.
 */
export function DrugsToolbar({ table }: Props) {
  const { data: categories } = useDrugCategories()
  const globalFilter = (table.getState().globalFilter as string) ?? ''
  const [text, setText] = useState(globalFilter)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.trim() !== globalFilter) table.setGlobalFilter(text)
    }, 300)
    return () => clearTimeout(timer)
  }, [text, globalFilter, table])

  const isFiltered =
    table.getState().columnFilters.length > 0 || globalFilter !== ''

  return (
    <div className='flex items-center justify-between'>
      <div className='flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2'>
        <Input
          placeholder='Tìm theo tên, hoạt chất, mã thuốc, số đăng ký...'
          value={text}
          onChange={(e) => setText(e.target.value)}
          className='h-8 w-full sm:w-72'
        />
        <div className='flex flex-wrap gap-2'>
          <DataTableFacetedFilter
            column={table.getColumn('categoryId')}
            title='Nhóm thuốc'
            options={(categories ?? []).map((c) => ({
              label: c.name,
              value: c.id,
            }))}
          />
          <DataTableFacetedFilter
            column={table.getColumn('dosageForm')}
            title='Dạng bào chế'
            options={DOSAGE_OPTIONS}
          />
          <DataTableFacetedFilter
            column={table.getColumn('status')}
            title='Trạng thái'
            options={STATUS_OPTIONS}
          />
        </div>
        {isFiltered && (
          <Button
            variant='ghost'
            onClick={() => {
              setText('')
              table.resetColumnFilters()
              table.setGlobalFilter('')
            }}
            className='h-8 px-2 lg:px-3'
          >
            Bỏ lọc
            <Cross2Icon className='ms-2 h-4 w-4' />
          </Button>
        )}
      </div>
      <DataTableViewOptions table={table} />
    </div>
  )
}
