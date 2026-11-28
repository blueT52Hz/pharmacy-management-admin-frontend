import { useState } from 'react'
import { Check, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import type { InternalUseType } from '@/api/contract'
import {
  useCreateInternalUseType,
  useDeleteInternalUseType,
  useInternalUseTypes,
  useUpdateInternalUseType,
} from '@/api/hooks/use-internal-use-types'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Gọi khi vừa thêm loại mới — ô chọn trong phiếu tự chọn luôn loại đó. */
  onCreated?: (t: InternalUseType) => void
}

const errMsg = (e: unknown, fallback: string) => getApiError(e)?.message ?? fallback

/** Danh mục Loại xuất (KiotViet "Tạo mới"): thêm, đổi tên, xoá loại chưa có phiếu dùng. */
export function InternalUseTypeManagerDialog({ open, onOpenChange, onCreated }: Props) {
  const { data: types = [] } = useInternalUseTypes()
  const create = useCreateInternalUseType()
  const update = useUpdateInternalUseType()
  const remove = useDeleteInternalUseType()
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<InternalUseType | null>(null)

  const add = async () => {
    if (!name.trim()) return
    try {
      const t = await create.mutateAsync({ name: name.trim() })
      toast.success(`Đã thêm loại xuất "${t.name}"`)
      setName('')
      onCreated?.(t)
    } catch (e) {
      toast.error(errMsg(e, 'Thêm loại xuất thất bại'))
    }
  }
  const saveEdit = async () => {
    if (!editing?.name.trim()) return
    try {
      await update.mutateAsync({ id: editing.id, input: { name: editing.name.trim() } })
      setEditing(null)
    } catch (e) {
      toast.error(errMsg(e, 'Đổi tên thất bại'))
    }
  }
  const del = async (t: InternalUseType) => {
    try {
      await remove.mutateAsync(t.id)
      toast.success(`Đã xoá loại xuất "${t.name}"`)
    } catch (e) {
      toast.error(errMsg(e, 'Xoá loại xuất thất bại'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='text-start'>
          <DialogTitle>Loại xuất</DialogTitle>
          <DialogDescription>Dùng chung cho mọi chi nhánh. Loại đã có phiếu dùng thì không xoá được.</DialogDescription>
        </DialogHeader>
        <form className='flex gap-2' onSubmit={(e) => { e.preventDefault(); void add() }}>
          <Input autoFocus placeholder='Tên loại xuất mới' value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          <Button type='submit' disabled={!name.trim() || create.isPending}>
            {create.isPending ? <Loader2 className='size-4 animate-spin' /> : <Plus className='size-4' />} Thêm
          </Button>
        </form>
        <ul className='max-h-72 divide-y overflow-y-auto rounded-md border'>
          {types.map((t) => (
            <li key={t.id} className='flex items-center gap-2 px-3 py-1.5 text-sm'>
              {editing?.id === t.id ? (
                <>
                  <Input
                    className='h-8'
                    autoFocus
                    value={editing.name}
                    maxLength={100}
                    aria-label='Tên loại xuất'
                    onChange={(e) => setEditing({ id: t.id, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void saveEdit()
                      if (e.key === 'Escape') setEditing(null)
                    }}
                  />
                  <Button size='icon' variant='ghost' className='size-7' aria-label='Lưu tên' onClick={() => void saveEdit()}>
                    <Check className='size-4' />
                  </Button>
                  <Button size='icon' variant='ghost' className='size-7' aria-label='Bỏ sửa' onClick={() => setEditing(null)}>
                    <X className='size-4' />
                  </Button>
                </>
              ) : (
                <>
                  <span className='me-auto'>{t.name}</span>
                  <Button size='icon' variant='ghost' className='size-7' aria-label={`Sửa ${t.name}`} onClick={() => setEditing({ id: t.id, name: t.name })}>
                    <Pencil className='size-4' />
                  </Button>
                  <Button size='icon' variant='ghost' className='text-destructive size-7' aria-label={`Xoá ${t.name}`} disabled={remove.isPending} onClick={() => setPendingDelete(t)}>
                    <Trash2 className='size-4' />
                  </Button>
                </>
              )}
            </li>
          ))}
          {types.length === 0 && <li className='text-muted-foreground px-3 py-3 text-sm'>Chưa có loại xuất nào</li>}
        </ul>
      </DialogContent>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => { if (!o) setPendingDelete(null) }}
        title='Xoá loại xuất?'
        desc={`Xoá loại xuất "${pendingDelete?.name ?? ''}"? Loại đã có phiếu dùng thì không xoá được.`}
        confirmText='Xoá'
        destructive
        isLoading={remove.isPending}
        handleConfirm={() => {
          const t = pendingDelete
          setPendingDelete(null)
          if (t) void del(t)
        }}
      />
    </Dialog>
  )
}
