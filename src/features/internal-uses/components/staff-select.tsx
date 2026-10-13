import { useInternalUseStaff } from '@/api/hooks/use-internal-uses'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'

type Props = {
  branchId: string | null
  value: string
  onChange: (id: string) => void
  placeholder: string
  ariaLabel: string
  allowClear?: boolean
  disabled?: boolean
}

/** Chọn nhân viên của chi nhánh (Người xuất / Người nhận). */
export function StaffSelect({ branchId, ...rest }: Props) {
  const { data: staff = [] } = useInternalUseStaff(branchId)
  return (
    <DocSearchSelect
      {...rest}
      emptyText='Không tìm thấy nhân viên'
      options={staff.map((u) => ({ value: u.id, label: u.fullName }))}
    />
  )
}
