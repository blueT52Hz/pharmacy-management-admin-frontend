import { SettingsSwitchField } from '../components/settings-switch-field'

/** "Quản lý khách hàng theo chi nhánh". Chỉ hiển thị, trang hỏi xác nhận rồi mới lưu. */
export function CustomerByBranchCard({ value, disabled, onChange }: {
  value: boolean
  disabled: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <SettingsSwitchField
      id='customer-by-branch'
      className='col-span-full'
      label='Quản lý khách hàng theo chi nhánh'
      hint='Quản lý danh sách khách hàng theo từng chi nhánh thay vì trên toàn hệ thống. Bật: mỗi khách hàng thuộc chi nhánh đã tạo ra họ; bán hàng chỉ tìm được khách hàng của chi nhánh đang làm việc.'
      checked={value}
      disabled={disabled}
      onCheckedChange={onChange}
    />
  )
}
