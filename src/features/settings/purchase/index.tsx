import { Controller } from 'react-hook-form'
import { useCan } from '@/hooks/use-can'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { SettingsSwitchField } from '../components/settings-switch-field'
import { useStoreSettingsForm } from '../components/use-store-settings-form'
import { PurchaseExpenseTypeTable } from './purchase-expense-type-table'

const KEYS = ['purchaseExpenseEnabled'] as const
const FORM_ID = 'settings-purchase-form'

/** Thiết lập → Mua hàng (KiotViet): công tắc "Quản lý chi phí nhập hàng" + danh mục loại chi phí. */
export function SettingsPurchase() {
  const { settings, ready, isSaving, form, edit, save } = useStoreSettingsForm(KEYS)
  const canEdit = useCan('product:update')

  const submit = form.handleSubmit(async (values) => {
    if (edit.editing) await save(values)
  })

  return (
    <SettingsPage
      page='purchase'
      title='Mua hàng'
      desc='Thiết lập nhập hàng, chi phí nhập hàng.'
      readOnly={!canEdit}
      actions={
        canEdit ? (
          <SettingsEditActions edit={edit} formId={FORM_ID} isSaving={isSaving} disabled={!ready} />
        ) : undefined
      }
    >
      <SettingsRows>
        <SettingsRow data-tour='settings-purchase-expense-toggle' title='Chi phí nhập hàng' desc='Bật hoặc tắt tính năng.'>
          <form id={FORM_ID} onSubmit={submit} className='col-span-full'>
            <Controller
              control={form.control}
              name='purchaseExpenseEnabled'
              render={({ field }) => (
                <SettingsSwitchField
                  id='purchase-expense-enabled'
                  label='Quản lý chi phí nhập hàng'
                  hint='Theo dõi các loại chi phí nhập hàng phát sinh như phí dịch vụ, phí lưu kho.'
                  checked={field.value}
                  disabled={!edit.editing || isSaving}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </form>
        </SettingsRow>
        {/* Theo giá trị đã lưu: gạt công tắc mà chưa lưu thì bảng chưa đổi. */}
        {settings.purchaseExpenseEnabled && (
          <SettingsRow title='Danh mục loại chi phí' desc='Các khoản dùng trong phiếu nhập.'>
            <PurchaseExpenseTypeTable editable={edit.editing && canEdit} />
          </SettingsRow>
        )}
      </SettingsRows>
    </SettingsPage>
  )
}
