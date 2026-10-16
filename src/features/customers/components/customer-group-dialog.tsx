import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { CustomerGroup } from '@/api/contract'
import { useCreateCustomerGroup, useDeleteCustomerGroup, useUpdateCustomerGroup } from '@/api/hooks/use-customer-groups'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'

/** Tạo / sửa / xoá nhóm khách hàng. `group` có = sửa. */
export function CustomerGroupDialog({ open, onOpenChange, group }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  group?: CustomerGroup
}) {
  const create = useCreateCustomerGroup()
  const update = useUpdateCustomerGroup()
  const remove = useDeleteCustomerGroup()
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(group?.name ?? '')
    setNote(group?.note ?? '')
    setError(null)
  }, [open, group])

  const save = async () => {
    if (!name.trim()) return setError('Thiếu tên nhóm')
    try {
      const input = { name: name.trim(), note: note.trim() }
      if (group) await update.mutateAsync({ id: group.id, input })
      else await create.mutateAsync(input)
      toast.success(group ? 'Đã lưu nhóm khách hàng' : 'Đã tạo nhóm khách hàng')
      onOpenChange(false)
    } catch (e) {
      const api = getApiError(e)
      if (api?.code === 'DUPLICATE_GROUP_NAME') setError(api.message)
      else toast.error(api?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const doDelete = async () => {
    if (!group) return
    try {
      await remove.mutateAsync(group.id)
      toast.success(`Đã xoá nhóm ${group.name}`)
      setConfirmDelete(false)
      onOpenChange(false)
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{group ? 'Sửa nhóm khách hàng' : 'Thêm nhóm khách hàng'}</DialogTitle>
            <DialogDescription>Dùng để phân loại và lọc khách hàng.</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <div className='space-y-1.5'>
              <Label htmlFor='kg-name'>Tên nhóm <span className='text-destructive'>*</span></Label>
              <Input id='kg-name' value={name} aria-invalid={!!error} onChange={(e) => { setName(e.target.value); setError(null) }} />
              {error && <p className='text-destructive text-sm'>{error}</p>}
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='kg-note'>Ghi chú</Label>
              <Textarea id='kg-note' rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter className='gap-2'>
            {group && (
              <Button variant='outline' className='text-destructive me-auto' onClick={() => setConfirmDelete(true)}>Xoá</Button>
            )}
            <Button variant='outline' onClick={() => onOpenChange(false)}>Bỏ qua</Button>
            <Button disabled={create.isPending || update.isPending} onClick={save}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        destructive
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        isLoading={remove.isPending}
        title={`Xoá nhóm ${group?.name ?? ''}?`}
        desc='Các khách hàng trong nhóm sẽ chuyển về "Chưa có nhóm".'
        confirmText='Xoá nhóm'
        handleConfirm={doDelete}
      />
    </>
  )
}
