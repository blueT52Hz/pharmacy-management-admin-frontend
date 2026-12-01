import { Controller, type Control } from 'react-hook-form'
import { CUSTOMER_REQUIRED_FIELD_LABELS, CUSTOMER_REQUIRED_FIELDS, type StoreSettings } from '@/api/contract'
import { SettingsSwitchField } from '../components/settings-switch-field'

/**
 * "Thiết lập thông tin bắt buộc": Tên luôn bắt buộc (khoá). Lưu do trang quyết định.
 * Mỗi trường một `Controller`: gộp cả object thì dữ liệu tải lại lúc đang sửa sẽ giữ giá trị cũ của cả những mục
 * người dùng không đụng, rồi lưu đè thay đổi của người khác.
 */
export function CustomerRequiredFieldsCard({ control, disabled }: {
  control: Control<Pick<StoreSettings, 'customerByBranch' | 'customerRequiredFields'>>
  disabled: boolean
}) {
  return (
    <>
      <SettingsSwitchField id='required-name' label='Tên khách hàng' checked disabled />
      {CUSTOMER_REQUIRED_FIELDS.map((field) => (
        <Controller
          key={field}
          control={control}
          name={`customerRequiredFields.${field}`}
          render={({ field: input }) => (
            <SettingsSwitchField
              id={`required-${field}`}
              label={CUSTOMER_REQUIRED_FIELD_LABELS[field]}
              checked={input.value}
              disabled={disabled}
              onCheckedChange={input.onChange}
            />
          )}
        />
      ))}
    </>
  )
}
