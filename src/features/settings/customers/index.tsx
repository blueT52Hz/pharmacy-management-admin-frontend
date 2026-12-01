import { useState } from 'react'
import { Controller } from 'react-hook-form'
import type { StoreSettings } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { useStoreSettingsForm } from '../components/use-store-settings-form'
import { CustomerByBranchCard } from './customer-by-branch-card'
import { CustomerRequiredFieldsCard } from './customer-required-fields-card'

const KEYS = ['customerByBranch', 'customerRequiredFields'] as const
const FORM_ID = 'settings-customers-form'
type Values = Pick<StoreSettings, (typeof KEYS)[number]>

/**
 * Thiết lập → Khách hàng (KiotViet). Chỉ nhóm "Quản lý khách hàng" với 2 thiết lập chạy thật;
 * nhóm "Chăm sóc khách hàng" (tích điểm, khuyến mại…) chưa làm nên không hiện.
 */
export function SettingsCustomers() {
  const { settings, ready, isSaving, form, edit, save } = useStoreSettingsForm(KEYS)
  const canEdit = useCan('customer:update')
  const disabled = !edit.editing || isSaving
  /** Giá trị chờ người dùng xác nhận đổi phạm vi khách hàng. */
  const [pending, setPending] = useState<Values | null>(null)

  const submit = form.handleSubmit(async (values) => {
    if (!edit.editing) return
    if (values.customerByBranch !== settings.customerByBranch) setPending(values)
    else await save(values)
  })

  const confirm = async () => {
    if (!pending) return
    setPending(null)
    await save(pending)
  }

  return (
    <SettingsPage
      page='customers'
      title='Khách hàng'
      desc='Thiết lập cách quản lý thông tin khách hàng.'
      readOnly={!canEdit}
      actions={
        canEdit ? (
          <SettingsEditActions edit={edit} formId={FORM_ID} isSaving={isSaving} disabled={!ready} />
        ) : undefined
      }
    >
      <form id={FORM_ID} onSubmit={submit}>
        <SettingsRows>
          <SettingsRow data-tour='settings-customers-by-branch' title='Phạm vi khách hàng' desc='Dùng chung hay tách theo chi nhánh.'>
            <Controller
              control={form.control}
              name='customerByBranch'
              render={({ field }) => (
                <CustomerByBranchCard value={field.value} disabled={disabled} onChange={field.onChange} />
              )}
            />
          </SettingsRow>
          <SettingsRow
            data-tour='settings-customers-required-fields'
            title='Thông tin bắt buộc'
            desc='Khách hàng cũ còn thiếu thông tin vẫn bán hàng bình thường, chỉ phải bổ sung khi sửa.'
          >
            <CustomerRequiredFieldsCard control={form.control} disabled={disabled} />
          </SettingsRow>
        </SettingsRows>
      </form>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.customerByBranch ? 'Bật quản lý khách hàng theo chi nhánh?' : 'Tắt quản lý khách hàng theo chi nhánh?'}
        desc={pending?.customerByBranch
          ? 'Khách hàng hiện có sẽ thuộc chi nhánh đã tạo ra họ. Khi bán hàng chỉ tìm được khách hàng của chi nhánh đang làm việc.'
          : 'Danh sách khách hàng sẽ dùng chung toàn hệ thống.'}
        confirmText={pending?.customerByBranch ? 'Bật' : 'Tắt'}
        handleConfirm={confirm}
      />
    </SettingsPage>
  )
}
