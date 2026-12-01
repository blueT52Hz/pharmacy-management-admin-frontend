import { Controller } from 'react-hook-form'
import { useCan } from '@/hooks/use-can'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { SettingsSwitchField } from '../components/settings-switch-field'
import { useStoreSettingsForm } from '../components/use-store-settings-form'

const KEYS = ['trackLotsEnabled'] as const
const FORM_ID = 'settings-products-form'

/** Thiết lập → Hàng hóa (KiotViet): công tắc "Quản lý tồn kho theo Lô, hạn sử dụng". */
export function SettingsProducts() {
  const { ready, isSaving, form, edit, save } = useStoreSettingsForm(KEYS)
  const canEdit = useCan('product:update')

  const submit = form.handleSubmit(async (values) => {
    if (edit.editing) await save(values)
  })

  return (
    <SettingsPage
      page='products'
      title='Hàng hóa'
      desc='Thiết lập cách quản lý hàng hóa và tồn kho của cửa hàng.'
      readOnly={!canEdit}
      actions={
        canEdit ? (
          <SettingsEditActions edit={edit} formId={FORM_ID} isSaving={isSaving} disabled={!ready} />
        ) : undefined
      }
    >
      <form id={FORM_ID} onSubmit={submit}>
        <SettingsRows>
          <SettingsRow data-tour='settings-products-track-lots' title='Giá vốn, tồn kho' desc='Cách theo dõi tồn kho.'>
            <Controller
              control={form.control}
              name='trackLotsEnabled'
              render={({ field }) => (
                <SettingsSwitchField
                  id='track-lots-enabled'
                  className='col-span-full'
                  label='Quản lý tồn kho theo Lô, hạn sử dụng'
                  hint='Theo dõi các hàng hóa như thực phẩm chức năng, sữa theo lô, hạn sử dụng trong mọi giao dịch. Tắt: form hàng hóa ẩn tùy chọn theo lô, hàng tạo mới không theo lô. Hàng đã theo lô giữ nguyên. Thuốc luôn quản lý theo lô (GPP).'
                  checked={field.value}
                  disabled={!edit.editing || isSaving}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </SettingsRow>
        </SettingsRows>
      </form>
    </SettingsPage>
  )
}
