import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useInternalUseTypes } from '@/api/hooks/use-internal-use-types'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'
import { InternalUseTypeManagerDialog } from './internal-use-type-manager-dialog'

/** Ô "Loại xuất" ở panel phải: tìm được, cuối danh sách có "+ Thêm mới" (KiotViet). */
export function InternalUseTypeSelect({ value, onChange, disabled }: { value: string; onChange: (id: string) => void; disabled?: boolean }) {
  const { data: types = [] } = useInternalUseTypes()
  const canManage = useCan('stock-adjustment:create')
  const [manage, setManage] = useState(false)

  return (
    <>
      <DocSearchSelect
        ariaLabel='Loại xuất'
        placeholder='Chọn loại xuất'
        emptyText='Không có loại xuất phù hợp'
        disabled={disabled}
        options={types.map((t) => ({ value: t.id, label: t.name }))}
        value={value}
        onChange={onChange}
        footer={
          canManage
            ? (close) => (
                <Button variant='ghost' size='sm' className='text-primary w-full justify-start' onClick={() => { close(); setManage(true) }}>
                  <Plus className='size-4' /> Thêm mới
                </Button>
              )
            : undefined
        }
      />
      <InternalUseTypeManagerDialog
        open={manage}
        onOpenChange={setManage}
        onCreated={(t) => {
          onChange(t.id)
          setManage(false)
        }}
      />
    </>
  )
}
