import type { StoreSettings } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { useStoreSettingsForm } from '../components/use-store-settings-form'
import { CustomerRequiredFieldsCard } from './customer-required-fields-card'

const KEYS = ['customerRequiredFields'] as const
const FORM_ID = 'settings-customers-form'
type Values = Pick<StoreSettings, (typeof KEYS)[number]>

/**
 * Thiết lập → Khách hàng (KiotViet). Chỉ còn "Thông tin bắt buộc": khách là hồ sơ dùng chung toàn chuỗi nên không
 * còn thiết lập "quản lý theo chi nhánh"; nhóm "Chăm sóc khách hàng" (tích điểm, khuyến mại…) chưa làm nên không hiện.
 */
export function SettingsCustomers() {
  const { ready, isSaving, form, edit, save } = useStoreSettingsForm(KEYS)
  const canEdit = useCan('customer:update')
  const disabled = !edit.editing || isSaving

  const submit = form.handleSubmit(async (values: Values) => {
    if (!edit.editing) return
    await save(values)
  })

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
          <SettingsRow
            data-tour='settings-customers-required-fields'
            title='Thông tin bắt buộc'
            desc='Khách hàng cũ còn thiếu thông tin vẫn bán hàng bình thường, chỉ phải bổ sung khi sửa.'
          >
            <CustomerRequiredFieldsCard control={form.control} disabled={disabled} />
          </SettingsRow>
        </SettingsRows>
      </form>
    </SettingsPage>
  )
}
