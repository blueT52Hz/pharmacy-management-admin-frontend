import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { SettingsEdit } from './use-settings-edit'

export function SettingsEditButton({ onClick, disabled }: { onClick?: () => void; disabled?: boolean }) {
  return (
    <Button type='button' data-tour='settings-edit-button' disabled={disabled} onClick={onClick}>
      <Pencil className='size-4' />
      Chỉnh sửa
    </Button>
  )
}

type SettingsEditActionsProps = {
  edit: Pick<SettingsEdit<unknown>, 'editing' | 'isDirty' | 'startEdit' | 'cancelEdit'>
  /** `id` của form mà nút "Lưu" gửi đi. */
  formId: string
  isSaving?: boolean
  /** Khoá "Chỉnh sửa" khi dữ liệu chưa sẵn sàng. */
  disabled?: boolean
}

/**
 * "Chỉnh sửa" khi đang xem, "Hủy" + "Lưu" khi đang sửa. Mỗi nút có `key` riêng: nếu React dùng lại cùng một nút DOM,
 * cú bấm "Chỉnh sửa" sẽ gửi luôn form vì nút đã đổi thành `type=submit`.
 */
export function SettingsEditActions({ edit, formId, isSaving, disabled }: SettingsEditActionsProps) {
  if (!edit.editing) return <SettingsEditButton key='edit' disabled={disabled} onClick={edit.startEdit} />

  return (
    <div className='flex gap-2'>
      <Button key='cancel' type='button' variant='outline' disabled={isSaving} onClick={edit.cancelEdit}>
        Hủy
      </Button>
      <Button key='save' type='submit' form={formId} disabled={!edit.isDirty || isSaving}>
        Lưu
      </Button>
    </div>
  )
}
