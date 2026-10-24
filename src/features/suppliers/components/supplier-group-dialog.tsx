import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { SupplierGroup } from '@/api/contract'
import { useCreateSupplierGroup, useDeleteSupplierGroup, useUpdateSupplierGroup } from '@/api/hooks/use-supplier-groups'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'

/** Tạo / sửa / xoá nhóm NCC. `group` có = sửa. */
export function SupplierGroupDialog({ open, onOpenChange, group: groupProp }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  group?: SupplierGroup
}) {
  // Cha xoá `group` ngay khi đóng → giữ nhóm của lần mở gần nhất để tiêu đề không chớp "Thêm…" lúc hiệu ứng đóng.
  const [group, setGroup] = useState(groupProp)
  if (open && group !== groupProp) setGroup(groupProp)
  const create = useCreateSupplierGroup()
  const update = useUpdateSupplierGroup()
  const remove = useDeleteSupplierGroup()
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
      toast.success(group ? 'Đã lưu nhóm nhà cung cấp' : 'Đã tạo nhóm nhà cung cấp')
      onOpenChange(false)
    } catch (e) {
      const api = getApiError(e)
      if (api?.code === 'DUPLICATE_GROUP_NAME' || api?.code === 'DUPLICATE_CODE') setError(api.message)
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
            <DialogTitle>{group ? 'Sửa nhóm nhà cung cấp' : 'Thêm nhóm nhà cung cấp'}</DialogTitle>
            <DialogDescription>Dùng để phân loại và lọc nhà cung cấp.</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <div className='space-y-1.5'>
              <Label htmlFor='sg-name'>Tên nhóm <span className='text-destructive'>*</span></Label>
              <Input id='sg-name' value={name} aria-invalid={!!error} onChange={(e) => { setName(e.target.value); setError(null) }} />
              {error && <p className='text-destructive text-sm'>{error}</p>}
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='sg-note'>Ghi chú</Label>
              <Textarea id='sg-note' rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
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
        desc='Các nhà cung cấp trong nhóm sẽ chuyển về "Chưa có nhóm".'
        confirmText='Xoá nhóm'
        handleConfirm={doDelete}
      />
    </>
  )
}
